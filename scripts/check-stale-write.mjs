#!/usr/bin/env node
// The canvas refuses a write to a drawing the user changed in the browser
// after the agent last read it, until the agent reads it again (PR 04).
// Drives the real build — `dist/bin.js` for the CLI, `dist/index.js` over
// stdio for MCP — and the canvas servers they spawn. HOME points at a
// sandbox. A WebSocket client stands in for the browser tab: it reads the
// scene, changes it the way the user or the tab would, and syncs it back.
// POSIX only. An argument runs only the cases whose name contains it.

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path, { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import WebSocket from 'ws';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const binPath = join(repoRoot, 'dist', 'bin.js');
const mcpPath = join(repoRoot, 'dist', 'index.js');
const { projectDrawings } = await import(pathToFileURL(join(repoRoot, 'dist', 'core', 'drawing-revisions.js')).href);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-stale-')));
const home = join(sandbox, 'home');
const sessionsDir = join(home, '.excalidraw-architect', 'sessions');
const repo = join(sandbox, 'repo');
for (const dir of [join(repo, '.git'), home]) fs.mkdirSync(dir, { recursive: true });

const baseEnv = { ...process.env, HOME: home, LOG_LEVEL: 'error' };
delete baseEnv.PORT;

function cli(args) {
  const result = spawnSync(process.execPath, [binPath, ...args], { cwd: sandbox, env: baseEnv, encoding: 'utf-8' });
  let json;
  try { json = JSON.parse(result.stdout); } catch { /* not JSON */ }
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, json };
}

function cliOk(args) {
  const result = cli(args);
  assert.equal(result.status, 0, `${args.join(' ')} failed (${result.status}): ${result.stderr}`);
  return result;
}

const recordFiles = () => (fs.existsSync(sessionsDir) ? fs.readdirSync(sessionsDir).filter(f => f.endsWith('.json')) : []);

function endAll() {
  for (const file of recordFiles()) {
    try { process.kill(JSON.parse(fs.readFileSync(join(sessionsDir, file), 'utf-8')).pid, 'SIGKILL'); } catch { /* gone */ }
    fs.rmSync(join(sessionsDir, file), { force: true });
  }
}

const baseOf = key => `http://127.0.0.1:${JSON.parse(fs.readFileSync(join(sessionsDir, `${key}.json`), 'utf-8')).port}`;

async function api(key, method, route, body) {
  const response = await fetch(`${baseOf(key)}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}

const elementsOf = async key => (await api(key, 'GET', '/api/elements')).json.elements;
const byId = (elements, id) => elements.find(el => el.id === id);

// A browser tab on the canvas. `edit` is the tab's sync after the user, or
// the tab itself, changed the scene: read it all, change it, send it all back.
async function openFakeTab(key) {
  const socket = new WebSocket(`${baseOf(key).replace('http', 'ws')}/`);
  await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject); });
  return {
    // `userChangedIds`: the elements the user changed, as the real tab reports
    // them. Left out, as an older tab or another client would.
    async edit(change, userChangedIds) {
      const synced = await api(key, 'POST', '/api/elements/sync', {
        elements: change(await elementsOf(key)),
        timestamp: new Date().toISOString(),
        ...(userChangedIds ? { userChangedIds } : {})
      });
      assert.equal(synced.status, 200, JSON.stringify(synced.json));
    },
    close: () => socket.close()
  };
}

const moved = (id, dx) => elements => elements.map(el => (el.id === id ? { ...el, x: el.x + dx } : el));

// One MCP stdio process, talking 2025-era JSON-RPC.
class McpClient {
  constructor() {
    this.child = spawn(process.execPath, [mcpPath], { cwd: sandbox, env: baseEnv, stdio: ['pipe', 'pipe', 'pipe'] });
    this.nextId = 1;
    this.pending = new Map();
    let buffer = '';
    this.child.stdout.on('data', chunk => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines.filter(l => l.trim())) {
        const message = JSON.parse(line);
        this.pending.get(message.id)?.(message);
        this.pending.delete(message.id);
      }
    });
    this.child.stderr.on('data', () => {});
  }

  request(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`MCP ${method} timed out`)), 20000);
      this.pending.set(id, message => { clearTimeout(timer); resolve(message); });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  async init() {
    await this.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'archdraw-stale-write-test', version: '0.0.0' }
    });
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return this;
  }

  async start() {
    const started = await this.callOk('session_start', { projectPath: repo });
    return started.match(/canvas session ([0-9a-f]{6})/i)?.[1];
  }

  async call(name, args = {}) {
    const response = await this.request('tools/call', { name, arguments: args });
    assert.equal(response.error, undefined, `${name}: JSON-RPC error ${JSON.stringify(response.error)}`);
    return { isError: response.result.isError === true, text: response.result.content.map(c => c.text ?? '').join('\n') };
  }

  async callOk(name, args) {
    const result = await this.call(name, args);
    assert.equal(result.isError, false, `${name} failed: ${result.text}`);
    return result.text;
  }

  kill() {
    this.child.kill();
    return new Promise(resolve => this.child.once('exit', resolve));
  }
}

async function withMcp(run) {
  const mcp = await new McpClient().init();
  try {
    const key = await mcp.start();
    await run(mcp, key);
  } finally {
    await mcp.kill();
  }
}

function assertRefused(result, frameName) {
  assert.equal(result.isError, true, `the write is refused: ${result.text}`);
  assert.match(result.text, new RegExp(`The user changed the drawing "${frameName}" \\(frame \\w+\\) in the browser after you last read it`));
  assert.match(result.text, /Read it again with describe_scene/);
  assert.doesNotMatch(result.text, /HTTP server unavailable/);
}

// Two drawings: "Checkout" with boxes A and B, "Billing" with box C.
const twoDrawings = [
  { id: 'F1', type: 'frame', name: 'Checkout', x: 0, y: 0, width: 640, height: 200 },
  { id: 'A', type: 'rectangle', x: 40, y: 40, width: 200, height: 60, text: 'Cart', frameId: 'F1' },
  { id: 'B', type: 'rectangle', x: 360, y: 40, width: 200, height: 60, text: 'Payment', frameId: 'F1' },
  { id: 'F2', type: 'frame', name: 'Billing', x: 800, y: 0, width: 320, height: 200 },
  { id: 'C', type: 'rectangle', x: 840, y: 40, width: 200, height: 60, text: 'Invoice', frameId: 'F2' }
];

// What the tab does to the agent's elements before it syncs them back,
// measured in a real browser: a label becomes a bound text with a new id
// right after its box, defaults are filled, a labelled box grows taller,
// arrows move a pixel and bind by startBinding/endBinding, and centered text
// slides left by half its width.
let labelIds = 0;
function inTabForm(elements) {
  const out = [];
  for (const el of elements) {
    const { label, start, end, createdAt, updatedAt, ...rest } = el;
    const tab = {
      strokeColor: '#1e1e1e', backgroundColor: 'transparent', fillStyle: 'solid', strokeStyle: 'solid',
      strokeWidth: 2, roughness: 1, opacity: 100, angle: 0, groupIds: [], roundness: null,
      isDeleted: false, boundElements: [], link: null, locked: false,
      ...rest
    };
    if (tab.type === 'arrow') {
      tab.x += 1;
      tab.y -= 1;
      tab.points = tab.points.map(([x, y]) => [x - 1, y + 1]);
      if (start) tab.startBinding = { elementId: start.id, focus: 0, gap: 8 };
      if (end) tab.endBinding = { elementId: end.id, focus: 0, gap: 8 };
    }
    if (tab.type === 'text' && tab.textAlign === 'center') {
      tab.width = 96;
      tab.x -= 48;
    } else if (tab.type === 'text') {
      tab.width = 57;
    }
    if (tab.type === 'text') {
      tab.height = 21.6;
      tab.originalText = tab.text;
    }
    out.push(tab);
    if (label) {
      const textId = `tab-label-${labelIds++}`;
      if (tab.type !== 'arrow') tab.height = 75;
      tab.boundElements = [...tab.boundElements, { type: 'text', id: textId }];
      out.push({
        id: textId, type: 'text', containerId: el.id, frameId: el.frameId ?? null,
        x: el.x + 20, y: el.y + 25, width: 120, height: 21.6,
        text: label.text, originalText: label.text, fontSize: label.fontSize, fontFamily: label.fontFamily,
        textAlign: 'center', verticalAlign: 'middle', strokeColor: '#1e1e1e', backgroundColor: 'transparent'
      });
    }
  }
  return out;
}

const scene = elements => new Map(elements.map(el => [el.id, el]));

// --- cases ---------------------------------------------------------------

async function mcpRefusesAWriteToADrawingTheUserChangedUntilItIsReadAgain() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: twoDrawings });
    const tab = await openFakeTab(key);
    try {
      const before = byId(await elementsOf(key), 'A').x;
      await tab.edit(moved('A', 50));

      assertRefused(await mcp.call('update_element', { id: 'B', backgroundColor: '#ffc9c9' }), 'Checkout');
      assert.equal(byId(await elementsOf(key), 'B').backgroundColor, undefined, 'nothing was written');
      await mcp.callOk('update_element', { id: 'C', backgroundColor: '#ffc9c9' });

      await mcp.callOk('describe_scene');
      await mcp.callOk('update_element', { id: 'B', backgroundColor: '#ffc9c9' });
      const after = await elementsOf(key);
      assert.equal(byId(after, 'B').backgroundColor, '#ffc9c9');
      assert.equal(byId(after, 'A').x, before + 50, 'A stays where the user put it');

      await mcp.callOk('update_element', { id: 'B', strokeColor: '#e03131' });
      await mcp.callOk('update_element', { id: 'B', text: 'Payment v2' });
    } finally {
      tab.close();
    }
  });
}

// The boxes of a drawing are placed against each other, so reading some of
// them is not reading the drawing: the user may have moved another one.
async function readingSomeElementsIsNotReadingTheDrawing() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: twoDrawings });
    const tab = await openFakeTab(key);
    try {
      const oldX = byId(await elementsOf(key), 'A').x;
      await tab.edit(moved('A', 50));

      await mcp.callOk('get_element', { id: 'B' });
      assertRefused(await mcp.call('update_element', { id: 'A', x: oldX }), 'Checkout');
      await mcp.callOk('query_elements', { type: 'rectangle' });
      assertRefused(await mcp.call('update_element', { id: 'A', x: oldX }), 'Checkout');
      assert.equal(byId(await elementsOf(key), 'A').x, oldX + 50, 'A stays where the user put it');

      await mcp.callOk('describe_scene');
      await mcp.callOk('update_element', { id: 'A', backgroundColor: '#ffc9c9' });
      const after = byId(await elementsOf(key), 'A');
      assert.equal(after.backgroundColor, '#ffc9c9');
      assert.equal(after.x, oldX + 50, 'and keeps it after the agent read the drawing and wrote');
    } finally {
      tab.close();
    }
  });
}

async function aSyncOfTheAgentsOwnWritesInTabFormIsNotAUserChange() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: [
      { id: 'F', type: 'frame', name: 'Flow', x: 0, y: 0, width: 800, height: 400 },
      { id: 'A', type: 'rectangle', x: 40, y: 40, width: 200, height: 60, text: 'Orders', frameId: 'F' },
      { id: 'B', type: 'rectangle', x: 360, y: 40, width: 200, height: 60, text: 'Billing', frameId: 'F' },
      { id: 'AB', type: 'arrow', x: 240, y: 70, startElementId: 'A', endElementId: 'B', text: 'pays', frameId: 'F' },
      { id: 'T1', type: 'text', x: 40, y: 200, text: 'left note', frameId: 'F' },
      { id: 'T2', type: 'text', x: 400, y: 200, text: 'centered title', textAlign: 'center', frameId: 'F' }
    ] });
    const tab = await openFakeTab(key);
    try {
      await tab.edit(inTabForm);
      await mcp.callOk('update_element', { id: 'B', text: 'Billing v2' });
      await mcp.callOk('update_element', { id: 'A', x: 60 });
      await tab.edit(inTabForm);
      await mcp.callOk('update_element', { id: 'B', backgroundColor: '#b2f2bb' });

      // Deleting a labelled box deletes its label too; the tab unbinds the
      // arrow, and detaches a label an older server left behind.
      await mcp.callOk('delete_element', { id: 'A' });
      await tab.edit(elements => elements.map(el => {
        if (el.containerId === 'A') return { ...el, containerId: null, frameId: null };
        if (el.id === 'AB') return { ...el, startBinding: null };
        return el;
      }));
      await mcp.callOk('update_element', { id: 'B', backgroundColor: '#ffec99' });
    } finally {
      tab.close();
    }
  });
}

async function writesThatReadFirstAreStillRefused() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: twoDrawings });
    const tab = await openFakeTab(key);
    try {
      await tab.edit(moved('A', 50));
      const before = await elementsOf(key);

      assertRefused(await mcp.call('align_elements', { elementIds: ['A', 'B'], alignment: 'left' }), 'Checkout');
      assertRefused(await mcp.call('lock_elements', { elementIds: ['A', 'B'] }), 'Checkout');
      assertRefused(await mcp.call('update_element', { id: 'B', x: 400 }), 'Checkout');
      assertRefused(await mcp.call('delete_element', { id: 'B' }), 'Checkout');
      assertRefused(await mcp.call('create_element', { type: 'rectangle', x: 40, y: 120, width: 200, height: 60, frameId: 'F1' }), 'Checkout');
      assertRefused(await mcp.call('duplicate_elements', { elementIds: ['B'] }), 'Checkout');
      const after = await elementsOf(key);
      assert.deepEqual(after.map(el => el.id).sort(), before.map(el => el.id).sort(), 'nothing was added or deleted');
      for (const id of ['A', 'B']) {
        assert.equal(byId(after, id).x, byId(before, id).x, `${id} did not move`);
        assert.equal(byId(after, id).locked, undefined, `${id} is not locked`);
      }
    } finally {
      tab.close();
    }
  });
}

async function cliRemembersWhatItReadBetweenCalls() {
  const key = cliOk(['session', 'start', '--project', repo]).json.session;
  const file = join(sandbox, 'cli-drawing.json');
  fs.writeFileSync(file, JSON.stringify(twoDrawings.slice(0, 3)));
  cliOk(['add', file, '--session', key]);
  const tab = await openFakeTab(key);
  try {
    await tab.edit(moved('A', 50));
    const update = ['update', 'B', '--set', '{"backgroundColor":"#ffc9c9"}', '--session', key];

    const refused = cli(update);
    assert.equal(refused.status, 1, `the update fails: ${refused.stdout}`);
    assert.match(refused.stderr, /The user changed the drawing "Checkout" \(frame F1\) in the browser after you last read it/);
    assert.match(refused.stderr, /CLI: describe/);

    cliOk(['get', 'B', '--session', key]);
    cliOk(['query', '--type', 'rectangle', '--session', key]);
    assert.equal(cli(update).status, 1, 'reading some elements is not reading the drawing');

    cliOk(['describe', '--session', key]);
    assert.equal(cliOk(update).json.element.backgroundColor, '#ffc9c9');
    assert.equal(fs.existsSync(join(sessionsDir, `${key}.revisions`)), true, 'the seen revisions live next to the record');
    assert.deepEqual(recordFiles(), [`${key}.json`], 'and are not read as a session record');
  } finally {
    tab.close();
  }
}

async function rawRestIsNotCheckedAndNeverStoresTheRevisions() {
  const key = cliOk(['session', 'start', '--project', repo]).json.session;
  assert.equal((await api(key, 'POST', '/api/elements/batch', { elements: twoDrawings })).status, 200);
  const tab = await openFakeTab(key);
  try {
    await tab.edit(moved('A', 50));
    assert.equal((await api(key, 'PUT', '/api/elements/B', { backgroundColor: '#ffc9c9' })).status, 200, 'a caller without baseRevisions takes no part');

    const { revisions } = (await api(key, 'GET', '/api/elements')).json;
    const put = await api(key, 'PUT', '/api/elements/B', { strokeColor: '#e03131', baseRevisions: revisions });
    assert.equal(put.status, 200, JSON.stringify(put.json));
    assert.equal('baseRevisions' in put.json.element, false);
    assert.equal('baseRevisions' in byId(await elementsOf(key), 'B'), false, 'the stored element has no baseRevisions');
    assert.equal(typeof put.json.revisions.F1, 'number', 'a write returns the revisions of what it touched');

    const bad = await api(key, 'PUT', '/api/elements/B', { strokeColor: '#000000', baseRevisions: { F1: 'old' } });
    assert.equal(bad.status, 400, 'baseRevisions must map frames to numbers');
  } finally {
    tab.close();
  }
}

async function aRevisionSeenBeforeAClearDoesNotPassAfterIt() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: twoDrawings.slice(0, 3) });
    for (const x of [44, 48, 52, 56]) await mcp.callOk('update_element', { id: 'B', x: 360 + x });
    await mcp.callOk('describe_scene');

    // Another client clears the canvas and draws the same frame id again.
    assert.equal((await api(key, 'DELETE', '/api/elements/clear')).status, 200);
    assert.equal((await api(key, 'POST', '/api/elements/batch', { elements: twoDrawings.slice(0, 3) })).status, 200);
    const tab = await openFakeTab(key);
    try {
      await tab.edit(moved('A', 50));
      assertRefused(await mcp.call('update_element', { id: 'B', backgroundColor: '#ffc9c9' }), 'Checkout');
    } finally {
      tab.close();
    }
  });
}

// A file the agent saved shows it nothing of the drawing: the answer is the
// path and a count.
async function exportingToAFileIsNotReadingTheDrawing() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: twoDrawings });
    const tab = await openFakeTab(key);
    try {
      const oldX = byId(await elementsOf(key), 'A').x;
      await tab.edit(moved('A', 50));
      await mcp.callOk('export_scene', { filePath: 'saved.excalidraw', force: true });
      assertRefused(await mcp.call('update_element', { id: 'A', x: oldX }), 'Checkout');
      assert.equal(byId(await elementsOf(key), 'A').x, oldX + 50, 'A stays where the user put it');
      // Without a file the answer is the scene itself.
      await mcp.callOk('export_scene', {});
      await mcp.callOk('update_element', { id: 'B', backgroundColor: '#ffc9c9' });
    } finally {
      tab.close();
    }
  });

  const key = cliOk(['session', 'start', '--project', repo]).json.session;
  const file = join(sandbox, 'cli-export-drawing.json');
  fs.writeFileSync(file, JSON.stringify(twoDrawings.slice(0, 3)));
  cliOk(['add', file, '--session', key]);
  const tab = await openFakeTab(key);
  try {
    const oldX = byId(await elementsOf(key), 'A').x;
    await tab.edit(moved('A', 50));
    cliOk(['export', '--out', join(sandbox, 'cli-saved.excalidraw'), '--force', '--session', key]);
    const refused = cli(['update', 'A', '--set', JSON.stringify({ x: oldX }), '--session', key]);
    assert.equal(refused.status, 1, `the update fails: ${refused.stdout}`);
    assert.match(refused.stderr, /The user changed the drawing "Checkout"/);
    assert.equal(byId(await elementsOf(key), 'A').x, oldX + 50, 'A stays where the user put it');
    cliOk(['export', '--session', key]);
    cliOk(['update', 'B', '--set', '{"backgroundColor":"#ffc9c9"}', '--session', key]);
  } finally {
    tab.close();
  }
}

// A command that writes several elements is refused as a whole: the first
// element sits in a drawing the user left alone, the last in one the user changed.
async function aRefusedCommandWritesNothing() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: twoDrawings });
    const { groupId } = JSON.parse(await mcp.callOk('group_elements', { elementIds: ['A', 'C'] }));
    await mcp.callOk('lock_elements', { elementIds: ['B'] });
    const tab = await openFakeTab(key);
    try {
      await tab.edit(moved('C', 50));
      const before = await elementsOf(key);
      const commands = [
        ['align_elements', { elementIds: ['A', 'C'], alignment: 'bottom' }],
        ['distribute_elements', { elementIds: ['A', 'B', 'C'], direction: 'vertical' }],
        ['group_elements', { elementIds: ['A', 'C'] }],
        ['ungroup_elements', { groupId }],
        ['lock_elements', { elementIds: ['A', 'C'] }],
        ['unlock_elements', { elementIds: ['B', 'C'] }]
      ];
      for (const [tool, args] of commands) {
        assertRefused(await mcp.call(tool, args), 'Billing');
        assert.deepEqual(await elementsOf(key), before, `${tool} wrote nothing`);
      }
    } finally {
      tab.close();
    }
  });

  const key = cliOk(['session', 'start', '--project', repo]).json.session;
  const file = join(sandbox, 'cli-partial-drawing.json');
  fs.writeFileSync(file, JSON.stringify(twoDrawings));
  cliOk(['add', file, '--session', key]);
  const tab = await openFakeTab(key);
  try {
    await tab.edit(moved('C', 50));
    const before = await elementsOf(key);
    const patch = join(sandbox, 'cli-partial-patch.json');
    fs.writeFileSync(patch, JSON.stringify({
      create: [{ id: 'D', type: 'rectangle', x: 40, y: 120, width: 120, height: 40, frameId: 'F1' }],
      update: [{ id: 'A', set: { backgroundColor: '#b2f2bb' } }, { id: 'C', set: { backgroundColor: '#ffc9c9' } }],
      delete: ['B']
    }));
    for (const args of [['apply', patch], ['arrange', 'align', '--ids', 'A,C', '--to', 'bottom']]) {
      const refused = cli([...args, '--session', key]);
      assert.equal(refused.status, 1, `${args[0]} fails: ${refused.stdout}`);
      assert.match(refused.stderr, /The user changed the drawing "Billing"/);
      assert.deepEqual(await elementsOf(key), before, `${args.join(' ')} wrote nothing`);
    }
  } finally {
    tab.close();
  }
}

// The real tab names the elements the user changed. A drawing the sync
// changed without one of them is the tab's own rewrite, not the user's.
async function aSyncNamesTheElementsTheUserChanged() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: [
      ...twoDrawings.filter(el => el.id !== 'B' && el.id !== 'C'),
      { id: 'B', type: 'rectangle', x: 360, y: 40, width: 200, height: 60, text: 'a\tb', frameId: 'F1' },
      { id: 'C', type: 'rectangle', x: 840, y: 40, width: 200, height: 60, text: 'c\td', frameId: 'F2' },
      { id: 'E', type: 'rectangle', x: 840, y: 120, width: 200, height: 60, text: 'Receipt', frameId: 'F2' }
    ] });
    // The tab turns a tab character into spaces in every label it shows.
    const rewrite = elements => elements.map(el =>
      (el.label?.text.includes('\t') ? { ...el, label: { ...el.label, text: el.label.text.replace(/\t/g, '        ') } } : el));
    const tab = await openFakeTab(key);
    try {
      await tab.edit(rewrite, []);
      await mcp.callOk('update_element', { id: 'B', backgroundColor: '#ffc9c9' });
      await mcp.callOk('update_element', { id: 'C', backgroundColor: '#ffc9c9' });

      await tab.edit(elements => rewrite(moved('A', 50)(elements)), ['A']);
      assertRefused(await mcp.call('update_element', { id: 'B', strokeColor: '#e03131' }), 'Checkout');
      await mcp.callOk('update_element', { id: 'C', strokeColor: '#e03131' });

      // A named element whose compared values did not change leaves its
      // drawing alone, though the tab rewrote another element in it.
      await mcp.callOk('update_element', { id: 'E', text: 'e\tf' });
      await tab.edit(elements => rewrite(elements.map(el => (el.id === 'C' ? { ...el, strokeWidth: 4 } : el))), ['C']);
      await mcp.callOk('update_element', { id: 'E', strokeColor: '#e03131' });

      // A deleted element is no longer in the sync; its drawing is still found.
      await mcp.callOk('describe_scene');
      await tab.edit(elements => elements.filter(el => el.id !== 'B'), ['B']);
      assertRefused(await mcp.call('update_element', { id: 'A', strokeColor: '#e03131' }), 'Checkout');

      // A box the user moves to another drawing changes both.
      await mcp.callOk('describe_scene');
      await tab.edit(elements => elements.map(el => (el.id === 'E' ? { ...el, frameId: 'F1', x: 40, y: 120 } : el)), ['E']);
      assertRefused(await mcp.call('update_element', { id: 'A', strokeColor: '#1971c2' }), 'Checkout');
      assertRefused(await mcp.call('update_element', { id: 'C', strokeColor: '#1971c2' }), 'Billing');
    } finally {
      tab.close();
    }
  });
}

// A label is part of its box's drawing even when it carries no frameId.
async function aLabelWriteCountsForItsBoxsDrawing() {
  await withMcp(async (mcp, key) => {
    await mcp.callOk('batch_create_elements', { elements: twoDrawings });
    const tab = await openFakeTab(key);
    try {
      await tab.edit(elements => [...moved('A', 50)(elements), {
        id: 'L1', type: 'text', containerId: 'A', frameId: null, x: 110, y: 60, width: 60, height: 20,
        text: 'Cart', originalText: 'Cart', fontSize: 16, fontFamily: 6, textAlign: 'center', verticalAlign: 'middle'
      }]);
      assertRefused(await mcp.call('update_element', { id: 'L1', text: 'Agent label' }), 'Checkout');
      assertRefused(await mcp.call('delete_element', { id: 'L1' }), 'Checkout');
      const patch = join(sandbox, 'label-patch.json');
      fs.writeFileSync(patch, JSON.stringify({ create: [{ id: 'L2', type: 'text', containerId: 'A', x: 110, y: 60, text: 'Agent label' }] }));
      const refused = cli(['apply', patch, '--session', key]);
      assert.equal(refused.status, 1, `apply fails: ${refused.stdout}`);
      assert.match(refused.stderr, /The user changed the drawing "Checkout"/);
      assert.equal(byId(await elementsOf(key), 'L1').text, 'Cart', 'the label stays as the user left it');
    } finally {
      tab.close();
    }
  });
}

// A command naming an element the user deleted still learns first that the
// drawing changed: the agent has to read it again either way.
async function aWriteToADrawingTheUserChangedIsRefusedBeforeAMissingElement() {
  const key = cliOk(['session', 'start', '--project', repo]).json.session;
  assert.equal((await api(key, 'POST', '/api/elements/batch', { elements: twoDrawings })).status, 200);
  const { revisions } = (await api(key, 'GET', '/api/elements')).json;
  const tab = await openFakeTab(key);
  try {
    await tab.edit(elements => moved('A', 50)(elements).filter(el => el.id !== 'B'));
    const write = await api(key, 'POST', '/api/elements/apply', {
      update: [{ id: 'A', x: 0 }, { id: 'B', x: 0 }],
      baseRevisions: revisions
    });
    assert.equal(write.status, 409, JSON.stringify(write.json));
    assert.equal(write.json.error, 'stale_drawing');
  } finally {
    tab.close();
  }
}

async function riskDetailsStayWithTheSameRiskThroughSync() {
  await withMcp(async (mcp, key) => {
    const risk = '삭제한 값은 복구할 수 없습니다';
    const riskDetail = '토큰이 있으면 카드 번호를 지웁니다.\nBilling.ts:42';
    await mcp.callOk('create_element', { id: 'db', type: 'rectangle', x: 120, y: 160, width: 200, height: 80, risk, riskDetail });
    const original = byId(await elementsOf(key), 'db');
    assert.equal(original.riskDetail, riskDetail);
    const { riskDetail: _detail, ...box } = original;
    const sync = async (elements, riskSources, userChangedIds) => {
      const result = await api(key, 'POST', '/api/elements/sync', { elements, riskSources, userChangedIds });
      assert.equal(result.status, 200, JSON.stringify(result.json));
      return elementsOf(key);
    };
    const copy = { ...box, id: 'copy', x: 640 };
    const moved = { ...box, y: 240 };
    const synced = await sync([
      moved, copy, { ...box, id: 'other', x: 1120, riskDetail: 'from the tab' },
      { ...box, id: 'different', y: 420, customData: { archdraw: { risk: '다른 위험' } } }
    ], { copy: 'db', different: 'db' });
    assert.equal(byId(synced, 'db').riskDetail, riskDetail, 'moving keeps the detail');
    assert.equal(byId(synced, 'copy').riskDetail, riskDetail, 'a copy gets its own detail');
    assert.equal(byId(synced, 'other').riskDetail, undefined, 'a matching sentence alone is not a copy');
    assert.equal(byId(synced, 'different').riskDetail, undefined, 'a different risk cannot inherit the detail');

    await sync([box], {}, ['copy']);
    const undone = await sync([box, copy], { copy: 'copy' }, ['copy']);
    assert.equal(byId(undone, 'copy').riskDetail, riskDetail, 'undo after a deletion sync');
    const opened = await sync([box, copy], { copy: null });
    assert.equal(byId(opened, 'copy').riskDetail, undefined, 'an image replaces the original even with the same id');
    await mcp.callOk('update_element', { id: 'copy', riskDetail });
    await mcp.callOk('update_element', { id: 'db', riskDetail: null });
    const replayed = await sync([original, copy], { db: 'copy' });
    assert.equal(byId(replayed, 'db').riskDetail, undefined, 'an old tab cannot restore a cleared detail');
    assert.equal(byId(replayed, 'db').customData.archdraw.risk, risk);
    assert.equal(byId(replayed, 'copy').riskDetail, riskDetail);
    await mcp.callOk('update_element', { id: 'copy', risk: '새 위험' });
    assert.equal(byId(await elementsOf(key), 'copy').riskDetail, undefined);
    await mcp.callOk('update_element', { id: 'copy', riskDetail: '새 근거' });
    await mcp.callOk('update_element', { id: 'db', riskDetail });
    await mcp.callOk('update_element', { id: 'db', risk: null });
    const delayed = await sync([original, copy], { db: 'db', copy: 'copy' });
    assert.equal(byId(delayed, 'db').customData.archdraw.risk, undefined, 'a delayed drag cannot undo a cleared risk');
    assert.equal(byId(delayed, 'copy').customData.archdraw.risk, '새 위험');
    assert.equal(byId(delayed, 'copy').riskDetail, '새 근거', 'a delayed drag cannot drop a newer detail');
    const stale = await sync([{ ...original, customData: { archdraw: { risk, riskDetail } } }, copy]);
    assert.equal(byId(stale, 'db').riskDetail, undefined, 'clearing the whole risk also clears the detail');
    assert.equal(byId(stale, 'db').customData.archdraw.riskDetail, undefined, 'no hidden detail in image metadata');
    assert.equal(byId(stale, 'copy').riskDetail, undefined, 'the same id now has a different risk');
  });
}

// --- the projection, without a server -------------------------------------

async function theProjectionSeesUserChangesButNotWhatTheTabDerives() {
  const server = [
    { id: 'F', type: 'frame', name: 'Flow', x: 0, y: 0, width: 800, height: 400 },
    { id: 'A', type: 'rectangle', x: 40, y: 40, width: 200, height: 60, frameId: 'F', label: { text: 'Orders', fontFamily: 6, fontSize: 16 } },
    { id: 'B', type: 'rectangle', x: 360, y: 40, width: 200, height: 60, frameId: 'F', backgroundColor: '#a5d8ff', fillStyle: 'solid', label: { text: 'Billing', fontFamily: 6, fontSize: 16 } },
    { id: 'AB', type: 'arrow', x: 248, y: 70, points: [[0, 0], [104, 0]], start: { id: 'A' }, end: { id: 'B' }, frameId: 'F', label: { text: 'pays', fontFamily: 6, fontSize: 14 } },
    { id: 'T1', type: 'text', x: 40, y: 200, text: 'left note', frameId: 'F' },
    { id: 'T2', type: 'text', x: 400, y: 200, text: 'centered title', textAlign: 'center', frameId: 'F' },
    { id: 'L', type: 'rectangle', x: 1000, y: 0, width: 100, height: 100 }
  ];
  const tab = inTabForm(server);
  const of = elements => projectDrawings(scene(elements)).get('F');
  assert.equal(of(tab), of(server), 'server form and tab form are the same drawing');
  assert.equal(of(inTabForm(tab)), of(server), 'the tab deriving again changes nothing');

  const change = (what, edit) => assert.notEqual(of(edit(structuredClone(tab))), of(tab), what);
  change('a box change', els => els.map(el => el.id === 'A' ? { ...el, customData: { archdraw: { change: 'NEW' } } } : el));
  change('an operation change', els => els.map(el => el.id === 'AB'
    ? { ...el, customData: { archdraw: { change: [{ name: 'pays', kind: 'REMOVED' }] } } } : el));
  const marked = (field, value) => of(tab.map(el => el.id === 'A' ? { ...el, customData: { archdraw: { [field]: value } } } : el));
  assert.notEqual(marked('risk', 'NEW'), marked('change', 'NEW'), 'a reason and a change can use the same word');
  assert.notEqual(marked('risk', '카드 삭제'), marked('risk', '카드 복구 불가'), 'editing only the reason changes the drawing');
  const detailed = riskDetail => of(tab.map(el => el.id === 'A'
    ? { ...el, riskDetail, customData: { archdraw: { risk: '카드 복구 불가' } } } : el));
  assert.notEqual(detailed('이전 조건'), detailed('새 조건'), 'editing only the risk detail changes the drawing');
  change('a risk on an arrow', els => els.map(el => el.id === 'AB'
    ? { ...el, customData: { archdraw: { risk: '승인은 취소할 수 없다' } } } : el));
  assert.equal(of([...tab, { id: 'summary', type: 'text', text: '복구 불가', frameId: 'F', x: 100, y: 15,
    customData: { archdraw: { annotationOf: 'A' } } }]), of(tab), 'placing a risk sentence is not a user edit');
  assert.equal(of([...tab, { id: 'auto', type: 'rectangle', frameId: 'F', x: 100, y: 15,
    customData: { archdraw: { annotationOf: 'AB' } } }]), of(tab), 'fitting a badge is not a user edit');
  change('a moved box', els => els.map(el => (el.id === 'A' ? { ...el, x: el.x + 10 } : el)));
  change('an edited label', els => els.map(el => (el.containerId === 'B' ? { ...el, text: 'Billing v2', originalText: 'Billing v2' } : el)));
  change('an added element', els => [...els, { id: 'N', type: 'ellipse', x: 40, y: 300, width: 80, height: 40, frameId: 'F' }]);
  change('a deleted element', els => els.filter(el => el.id !== 'T1'));
  change('a changed color', els => els.map(el => (el.id === 'B' ? { ...el, backgroundColor: '#ffc9c9' } : el)));
  change('a changed strokeStyle', els => els.map(el => (el.id === 'AB' ? { ...el, strokeStyle: 'dashed' } : el)));
  change('a dashed box', els => els.map(el => (el.id === 'A' ? { ...el, strokeStyle: 'dashed' } : el)));
  change('an edited free text', els => els.map(el => (el.id === 'T1' ? { ...el, text: 'left', originalText: 'left' } : el)));
  assert.equal(of(server.map(el => (el.id === 'L' ? { ...el, x: 5 } : el))), of(server), 'an element in no frame belongs to no drawing');
}

const cases = [
  riskDetailsStayWithTheSameRiskThroughSync,
  theProjectionSeesUserChangesButNotWhatTheTabDerives,
  mcpRefusesAWriteToADrawingTheUserChangedUntilItIsReadAgain,
  readingSomeElementsIsNotReadingTheDrawing,
  aSyncOfTheAgentsOwnWritesInTabFormIsNotAUserChange,
  writesThatReadFirstAreStillRefused,
  cliRemembersWhatItReadBetweenCalls,
  rawRestIsNotCheckedAndNeverStoresTheRevisions,
  aRevisionSeenBeforeAClearDoesNotPassAfterIt,
  exportingToAFileIsNotReadingTheDrawing,
  aRefusedCommandWritesNothing,
  aSyncNamesTheElementsTheUserChanged,
  aLabelWriteCountsForItsBoxsDrawing,
  aWriteToADrawingTheUserChangedIsRefusedBeforeAMissingElement
];

let failed = 0;
try {
  for (const fn of cases.filter(c => !process.argv[2] || c.name.includes(process.argv[2]))) {
    try {
      await fn();
      console.log(`  ok  ${fn.name}`);
    } catch (error) {
      failed++;
      console.error(`  FAIL ${fn.name}\n${error.stack}`);
    } finally {
      endAll();
    }
  }
} finally {
  endAll();
  fs.rmSync(sandbox, { recursive: true, force: true });
}

if (failed) {
  console.error(`stale-write: ${failed} of ${cases.length} cases failed`);
  process.exit(1);
}
console.log(`stale-write: all ${cases.length} cases passed`);
