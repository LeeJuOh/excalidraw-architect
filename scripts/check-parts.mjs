#!/usr/bin/env node
// Cylinder and queue parts (PR 06). Drives the real build: a canvas session
// started by `dist/bin.js`, `dist/index.js` over stdio for the agent's writes,
// REST for the rest, and a WebSocket client in place of a browser tab. HOME
// points at a sandbox so the session records do not touch the user's canvases.
// The browser half (resizing with the handle) is tests/browser/part-resize.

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
const { findLayoutProblems } = await import(pathToFileURL(join(repoRoot, 'dist', 'core', 'layout-check.js')).href);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-parts-')));
const home = join(sandbox, 'home');
const sessionsDir = join(home, '.excalidraw-architect', 'sessions');
const project = join(sandbox, 'project');
const elsewhere = join(sandbox, 'elsewhere');
for (const dir of [join(project, '.git'), elsewhere, home]) fs.mkdirSync(dir, { recursive: true });

const baseEnv = { ...process.env, HOME: home, LOG_LEVEL: 'error' };
delete baseEnv.PORT;

function cliOk(args, input) {
  const result = spawnSync(process.execPath, [binPath, ...args], { cwd: elsewhere, env: baseEnv, encoding: 'utf-8', input });
  assert.equal(result.status, 0, `${args.join(' ')} failed (${result.status}): ${result.stderr}`);
  return JSON.parse(result.stdout);
}

function endAll() {
  if (!fs.existsSync(sessionsDir)) return;
  for (const file of fs.readdirSync(sessionsDir).filter(f => f.endsWith('.json'))) {
    try { process.kill(JSON.parse(fs.readFileSync(join(sessionsDir, file), 'utf-8')).pid, 'SIGKILL'); } catch { /* gone */ }
    fs.rmSync(join(sessionsDir, file), { force: true });
  }
}

// One MCP stdio process, talking 2025-era JSON-RPC.
class McpClient {
  constructor() {
    this.child = spawn(process.execPath, [mcpPath], { cwd: elsewhere, env: baseEnv, stdio: ['pipe', 'pipe', 'ignore'] });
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
      clientInfo: { name: 'archdraw-parts-test', version: '0.0.0' }
    });
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return this;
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

const session = cliOk(['session', 'start', '--project', project]).session;
const port = JSON.parse(fs.readFileSync(join(sessionsDir, `${session}.json`), 'utf-8')).port;
const base = `http://127.0.0.1:${port}`;
const mcp = await new McpClient().init();
await mcp.callOk('session_attach', { key: session });

async function api(method, route, body) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const clear = () => api('DELETE', '/api/elements/clear');
const all = async () => (await api('GET', '/api/elements')).json.elements;
const get = async id => (await api('GET', `/api/elements/${id}`)).json.element;
const lineOf = (elements, bodyId) => elements.filter(el => el.customData?.archdraw?.decorationOf === bodyId);

// A tab stand-in that records what the server tells tabs.
async function listen() {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const messages = [];
  ws.on('message', raw => messages.push(JSON.parse(raw.toString())));
  await new Promise(resolve => ws.on('open', resolve));
  await sleep(50);
  messages.length = 0;
  return { messages, close: () => ws.close() };
}

const BODY_HIT_FILL = 'rgba(255, 255, 255, 0)';
const S = { strokeWidth: 1, fillStyle: 'solid', roughness: 1 };
const service = (id, x, y, text, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 60, backgroundColor: '#ffffff', strokeColor: '#1e1e1e', text, ...S, ...extra });
const cylinder = (id, x, y, text, extra = {}) => ({ id, type: 'rectangle', part: 'cylinder', x, y, backgroundColor: '#ffffff', strokeColor: '#1e1e1e', text, ...S, ...extra });
const queue = (id, x, y, text, extra = {}) => ({ id, type: 'rectangle', part: 'queue', x, y, backgroundColor: '#ffffff', strokeColor: '#1e1e1e', text, ...S, ...extra });
const arrow = (id, from, to) => ({ id, type: 'arrow', x: 0, y: 0, startElementId: from, endElementId: to, strokeColor: '#1e1e1e', endArrowhead: 'arrow', ...S });

const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.01, `${what}: ${a} is not ${b}`);
const box = el => {
  const xs = el.points.map(p => el.x + p[0]), ys = el.points.map(p => el.y + p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
// The cap is the first two arcs of the cylinder's loop, 17 points each.
const capHeight = line => {
  const ys = line.points.slice(0, 33).map(p => p[1]);
  return Math.max(...ys) - Math.min(...ys);
};

// Each live body has one locked line drawn inside its own box, and no line is
// left without its body. A cylinder line fills the body's box with a 16px cap;
// a queue line is three bars on the right that span the body's height.
function assertParts(elements) {
  const bodies = elements.filter(el => el.customData?.archdraw?.part);
  for (const body of bodies) {
    const lines = lineOf(elements, body.id);
    assert.equal(lines.length, 1, `${body.id} has ${lines.length} lines`);
    const [line] = lines;
    assert.equal(line.type, 'line');
    assert.equal(line.locked, true, 'the line is locked');
    assert.equal(line.frameId ?? null, body.frameId ?? null, 'the line is in the body\'s drawing');
    const b = box(line);
    const order = elements.indexOf(line) - elements.indexOf(body);
    if (body.customData.archdraw.part === 'cylinder') {
      near(b.x, body.x, `${body.id} line x`); near(b.y, body.y, `${body.id} line y`);
      near(b.w, body.width, `${body.id} line width`); near(b.h, body.height, `${body.id} line height`);
      near(capHeight(line), 16, `${body.id} cap`);
      assert.equal(order, -1, 'a cylinder line sits right under its body');
      assert.equal(body.strokeColor, 'transparent');
      assert.equal(body.backgroundColor, 'transparent');
    } else {
      near(b.y, body.y, `${body.id} bars top`); near(b.h, body.height, `${body.id} bars height`);
      near(b.x + b.w, body.x + body.width - 12, `${body.id} bars right`);
      assert.equal(order, 1, 'queue bars sit right over their body');
    }
  }
  const ids = new Set(bodies.map(el => el.id));
  for (const line of elements.filter(el => el.customData?.archdraw?.decorationOf)) {
    assert.ok(ids.has(line.customData.archdraw.decorationOf), `${line.id} has no body`);
  }
  return bodies.length;
}

function orders() {
  return [
    service('api', 40, 40, 'order-api\nservice · order-api'),
    cylinder('db', 360, 30, 'orders\nDB · PostgreSQL'),
    service('billing', 680, 40, 'billing\nservice · billing'),
    arrow('w', 'api', 'db'),
    arrow('r', 'billing', 'db')
  ];
}

// ---- cases ----

// Tabs append new elements in the order a create message lists them, so a
// cylinder's line must come right before its body and a queue's right after.
function assertAnnounced(message, bodyId, below) {
  const ids = message.type === 'element_created' ? [message.element.id] : message.elements.map(el => el.id);
  const offset = ids.indexOf(`${bodyId}~deco`) - ids.indexOf(bodyId);
  assert.equal(offset, below ? -1 : 1, `${bodyId} and its line go out as ${ids.join(', ')}`);
}

async function mcpCylinderIsOneBodyAndOneLockedLine() {
  const tab = await listen();
  const text = await mcp.callOk('batch_create_elements', { elements: orders() });
  await sleep(100);
  const created = tab.messages.filter(m => m.type === 'elements_batch_created');
  assert.equal(created.length, 1, 'one create message');
  assertAnnounced(created[0], 'db', true);
  tab.close();
  assert.doesNotMatch(text, /overlap|outside_frame|text_overlap|arrow_through/i, 'the line is not reported as a layout problem');
  const elements = await all();
  assert.equal(assertParts(elements), 1);
  const body = await get('db');
  assert.deepEqual(body.customData, { archdraw: { part: 'cylinder', strokeColor: '#1e1e1e', backgroundColor: '#ffffff' } });
  assert.deepEqual([body.width, body.height], [200, 80], 'a cylinder without a size is 200x80');
  assert.equal(body.label.strokeColor, '#1e1e1e', 'the label of a transparent body stays visible');
  const [line] = lineOf(elements, 'db');
  assert.equal(line.id, 'db~deco');
  assert.deepEqual([line.strokeColor, line.backgroundColor], ['#1e1e1e', '#ffffff']);
  assert.equal(line.strokeWidth, 1);
  for (const id of ['w', 'r']) {
    const end = (await get(id)).end;
    assert.equal(end.id, 'db', 'arrows bind to the body');
  }

  const scene = await mcp.callOk('describe_scene');
  assert.match(scene, /\[db\] rectangle .*part: cylinder/);
  assert.match(scene, /label: "orders\nDB · PostgreSQL"/);
  assert.doesNotMatch(scene, /~deco|line\(/, 'describe shows the body only');
  assert.match(scene, /Total elements: 5\b/);
}

// The layout check treats a part as its body: the line overlapping the body,
// or crossing a frame edge with it, is not a second problem.
async function layoutCheckSeesOnlyTheBody() {
  const res = await api('POST', '/api/elements/batch', {
    elements: [
      { id: 'f', type: 'frame', name: 'F', x: 0, y: 0, width: 400, height: 300 },
      { id: 'db', type: 'rectangle', x: 100, y: 100, width: 200, height: 80, frameId: 'f', label: { text: 'orders' }, customData: { archdraw: { part: 'cylinder' } } },
      { id: 'q', type: 'rectangle', x: 100, y: 200, width: 200, height: 60, frameId: 'f', label: { text: 'events' }, customData: { archdraw: { part: 'queue' } } }
    ]
  });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.deepEqual(res.json.layoutProblems, []);
  const scene = (await all()).map(el => (el.id === 'db' ? { ...el, x: 300 } : el));
  const moved = scene.find(el => el.id === 'db~deco');
  const shifted = scene.map(el => (el === moved ? { ...el, x: el.x + 200 } : el));
  assert.deepEqual(findLayoutProblems(shifted), [{ kind: 'outside_frame', id: 'db', frameId: 'f' }]);
}

async function putResizeRefitsTheLine() {
  await mcp.callOk('batch_create_elements', { elements: orders() });
  const tab = await listen();
  const res = await api('PUT', '/api/elements/db', { width: 360, height: 176 });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const elements = await all();
  assertParts(elements);
  const line = lineOf(elements, 'db')[0];
  near(box(line).w, 360, 'line width'); near(box(line).h, 176, 'line height');
  await sleep(100);
  const sent = tab.messages.filter(m => m.type === 'element_updated').map(m => m.element.id);
  assert.ok(sent.includes('db') && sent.includes('db~deco'), `tabs hear about the body and its line: ${sent}`);
  tab.close();
}

async function syncedResizeRefitsTheLine() {
  await mcp.callOk('batch_create_elements', { elements: orders() });
  const tab = await listen();
  // A tab that resized the body but left the line as it was.
  const scene = (await all()).map(el => el.id === 'db' ? { ...el, width: 300, height: 240 } : el);
  const res = await api('POST', '/api/elements/sync', { elements: scene });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const elements = await all();
  assertParts(elements);
  near(box(lineOf(elements, 'db')[0]).h, 240, 'line height after sync');
  await sleep(100);
  const fixed = tab.messages.find(m => m.type === 'element_updated' && m.element.id === 'db~deco');
  assert.ok(fixed, 'the fitted line goes back to the tabs');
  near(fixed.element.height, 240, 'the tab gets the fitted line');

  // A tab that fitted the line itself gets nothing back.
  tab.messages.length = 0;
  await api('POST', '/api/elements/sync', { elements: await all() });
  await sleep(100);
  assert.deepEqual(tab.messages.map(m => m.type), ['elements_synced']);
  tab.close();
}

// The server refitting a line a sync left wrong is not the user's change,
// whether the sync names what the user changed or, like an older client, does
// not. The agent's next write, without a read, is accepted.
async function aSyncTheServerRefitsIsNotTheUsersChange() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      { id: 'f', type: 'frame', name: 'Orders', x: 0, y: 0 },
      ...orders().map(el => (el.type === 'arrow' ? el : { ...el, frameId: 'f' }))
    ]
  });
  const tabs = [
    ['a line left where it was', elements => elements.map(el => (el.id === 'db~deco' ? { ...el, x: el.x + 40 } : el))],
    ['no line', elements => elements.filter(el => el.id !== 'db~deco')]
  ];
  let writes = 0;
  for (const [sent, scene] of tabs) {
    for (const userChangedIds of [[], undefined]) {
      const res = await api('POST', '/api/elements/sync', { elements: scene(await all()), userChangedIds });
      assert.equal(res.status, 200, JSON.stringify(res.json));
      assert.equal(assertParts(await all()), 1, 'the server fitted the line again');
      const write = await mcp.call('update_element', { id: 'api', text: `order-api ${++writes}` });
      assert.equal(write.isError, false, `${sent}, ${userChangedIds ? 'userChangedIds []' : 'no userChangedIds'}: ${write.text}`);
    }
  }
}

// The user sent the cylinder to the back and brought the queue to the front.
// A sync that left each line where it was gets them moved beside the bodies.
async function aSyncThatReordersBodiesGetsTheLinesMovedBack() {
  await mcp.callOk('batch_create_elements', { elements: [...orders(), queue('q', 360, 300, 'events')] });
  const scene = await all();
  const db = scene.find(el => el.id === 'db');
  const q = scene.find(el => el.id === 'q');
  const res = await api('POST', '/api/elements/sync', {
    elements: [db, ...scene.filter(el => el !== db && el !== q), q],
    userChangedIds: ['db', 'q']
  });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const elements = await all();
  assert.equal(assertParts(elements), 2);
  assert.deepEqual(elements.slice(0, 2).map(el => el.id), ['db~deco', 'db'], 'the cylinder stays at the back');
  assert.deepEqual(elements.slice(-2).map(el => el.id), ['q', 'q~deco'], 'the queue stays at the front');
}

// A line the server moves has no place in the tab's order yet. Its old index
// would make the tab renumber the elements around it.
async function aLineTheServerMovesDropsItsIndex() {
  await mcp.callOk('batch_create_elements', { elements: orders() });
  const scene = (await all()).map((el, i) => ({ ...el, index: `a${i}` }));
  assert.equal((await api('POST', '/api/elements/sync', { elements: scene })).status, 200);
  const stored = await all();
  assert.deepEqual(stored.map(el => el.index), scene.map(el => el.index), 'a sync that moves nothing keeps every index');
  const db = stored.find(el => el.id === 'db');
  const res = await api('POST', '/api/elements/sync', {
    elements: [{ ...db, index: 'Zz' }, ...stored.filter(el => el !== db)],
    userChangedIds: ['db']
  });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const elements = await all();
  assert.deepEqual(elements.slice(0, 2).map(el => [el.id, el.index]), [['db~deco', undefined], ['db', 'Zz']]);
  assertParts(elements);
}

// A part's line is in the groups of its body, so a group that holds a part
// moves and copies as one.
async function theLineTakesItsBodysGroups() {
  await mcp.callOk('batch_create_elements', { elements: orders() });
  const groups = async () => { const [line] = lineOf(await all(), 'db'); return line.groupIds ?? []; };
  assert.deepEqual(await groups(), []);
  for (const groupIds of [['g1'], ['g1', 'g2'], []]) {
    const scene = (await all()).map(el => (el.id === 'db' || el.id === 'api' ? { ...el, groupIds } : el));
    assert.equal((await api('POST', '/api/elements/sync', { elements: scene, userChangedIds: ['db', 'api'] })).status, 200);
    assert.deepEqual(await groups(), groupIds);
    assertParts(await all());
  }
}

// The fill that makes a filled cylinder clickable in the tab is the tab's
// own. A sync, an import or an agent that carries it stores transparent.
async function theTabOnlyFillNeverReachesTheStore() {
  await mcp.callOk('batch_create_elements', { elements: [...orders(), service('plain', 0, 400, 'plain')] });
  const carried = (await all()).map(el => (el.id === 'db' || el.id === 'plain' ? { ...el, backgroundColor: BODY_HIT_FILL } : el));
  assert.equal((await api('POST', '/api/elements/sync', { elements: carried, userChangedIds: ['db', 'plain'] })).status, 200);
  const fills = async () => Object.fromEntries((await all()).filter(el => el.type !== 'text' && el.type !== 'arrow').map(el => [el.id, el.backgroundColor]));
  assert.deepEqual(await fills(), { api: '#ffffff', 'db~deco': '#ffffff', db: 'transparent', billing: '#ffffff', plain: 'transparent' }, 'after a sync');
  assert.equal(JSON.stringify(await all()).includes(BODY_HIT_FILL), false, 'nothing in the store names the tab-only fill');

  await mcp.callOk('create_element', cylinder('named', 600, 400, 'cache', { backgroundColor: BODY_HIT_FILL }));
  await mcp.callOk('update_element', { id: 'db', backgroundColor: BODY_HIT_FILL });
  const after = await all();
  assert.deepEqual([lineOf(after, 'named')[0].backgroundColor, lineOf(after, 'db')[0].backgroundColor], ['transparent', 'transparent'], 'named by the agent');
  assert.equal(JSON.stringify(after).includes(BODY_HIT_FILL), false, 'nothing in the store names the tab-only fill');
  assertParts(after);
}

async function moveAlignAndFrameKeepTheLineOnTheBody() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      { id: 'f', type: 'frame', name: 'Orders', x: 0, y: 0 },
      ...orders().map(el => (el.type === 'arrow' ? el : { ...el, frameId: 'f' }))
    ]
  });
  assertParts(await all());
  assert.equal(lineOf(await all(), 'db')[0].frameId, 'f');
  await mcp.callOk('update_element', { id: 'db', x: 380, y: 200 });
  assertParts(await all());
  await mcp.callOk('align_elements', { elementIds: ['api', 'db'], alignment: 'top' });
  assert.equal((await get('db')).y, (await get('api')).y);
  assertParts(await all());
  await mcp.callOk('update_element', { id: 'f', x: 100, y: 50 });
  assertParts(await all());
}

async function colorsFollowTheBody() {
  await mcp.callOk('batch_create_elements', {
    elements: [cylinder('db', 0, 0, 'orders NEW', { strokeColor: '#2f9e44' }), queue('q', 320, 0, 'events\nqueue · Kafka')]
  });
  let elements = await all();
  assertParts(elements);
  assert.equal(lineOf(elements, 'db')[0].strokeColor, '#2f9e44', 'a cylinder draws in the stroke it was given');
  assert.match(await mcp.callOk('describe_scene'), /\[db\] rectangle .*stroke: #2f9e44/);

  await mcp.callOk('update_element', { id: 'db', strokeColor: '#e03131', strokeStyle: 'dashed', opacity: 60 });
  await mcp.callOk('update_element', { id: 'q', strokeColor: '#1971c2' });
  elements = await all();
  assertParts(elements);
  const dbLine = lineOf(elements, 'db')[0];
  assert.deepEqual([dbLine.strokeColor, dbLine.strokeStyle, dbLine.opacity], ['#e03131', 'dashed', 60]);
  assert.equal(lineOf(elements, 'q')[0].strokeColor, '#1971c2', 'queue bars take the box stroke');
  assert.equal((await get('q')).strokeColor, '#1971c2', 'a queue box draws itself');
}

// The agent makes a cylinder's fill or stroke transparent like a box's, later
// or when it draws the cylinder.
async function transparentReachesTheLine() {
  await mcp.callOk('create_element', cylinder('db', 0, 0, 'orders', { strokeColor: '#1971c2', backgroundColor: '#a5d8ff' }));
  const colors = async () => { const [line] = lineOf(await all(), 'db'); return [line.strokeColor, line.backgroundColor]; };
  await mcp.callOk('update_element', { id: 'db', backgroundColor: 'transparent' });
  const fillCleared = await colors();
  await mcp.callOk('update_element', { id: 'db', strokeColor: 'transparent', backgroundColor: '#ffc9c9' });
  const strokeCleared = await colors();
  assert.deepEqual([fillCleared, strokeCleared], [['#1971c2', 'transparent'], ['transparent', '#ffc9c9']], 'update_element sets transparent');
  await mcp.callOk('create_element', cylinder('hollow', 320, 0, 'cache', { backgroundColor: 'transparent' }));
  assert.equal(lineOf(await all(), 'hollow')[0].backgroundColor, 'transparent', 'a cylinder drawn without fill');
  assertParts(await all());
}

async function deleteDuplicateRestoreAndImportKeepOneLinePerBody() {
  await mcp.callOk('batch_create_elements', { elements: [...orders(), queue('q', 360, 300, 'events')] });
  await mcp.callOk('duplicate_elements', { elementIds: ['db', 'q'], offsetX: 0, offsetY: 400 });
  assert.equal(assertParts(await all()), 4, 'each copy gets its own line');

  await mcp.callOk('snapshot_scene', { name: 'parts' });
  await mcp.callOk('restore_snapshot', { name: 'parts' });
  assert.equal(assertParts(await all()), 4, 'a restore keeps the lines as they were');

  await mcp.callOk('export_scene', { filePath: 'parts.excalidraw' });
  await mcp.callOk('import_scene', { filePath: 'parts.excalidraw' });
  const imported = await all();
  assert.equal(assertParts(imported), 8, 'an imported copy gets lines for its new ids, no stale ones');
  assert.equal(imported.filter(el => el.customData?.archdraw?.decorationOf).length, 8);

  await mcp.callOk('delete_element', { id: 'db' });
  const afterDelete = await all();
  assert.equal(lineOf(afterDelete, 'db').length, 0, 'the line goes with its body');
  assertParts(afterDelete);

  const res = await api('DELETE', '/api/elements/q~deco');
  assert.equal(res.status, 200);
  assert.equal(lineOf(await all(), 'q').length, 1, 'a line deleted alone comes back');
  assertParts(await all());
}

async function singleCreateSendsTheBodyWithItsLine() {
  const tab = await listen();
  await mcp.callOk('create_element', cylinder('db', 0, 0, 'orders'));
  await mcp.callOk('create_element', queue('q', 320, 0, 'events'));
  await mcp.callOk('create_element', service('plain', 640, 0, 'plain'));
  await sleep(100);
  const created = tab.messages.filter(m => m.type === 'element_created' || m.type === 'elements_batch_created');
  assert.deepEqual(created.map(m => m.type), ['elements_batch_created', 'elements_batch_created', 'element_created']);
  assertAnnounced(created[0], 'db', true);
  assertAnnounced(created[1], 'q', false);
  assertParts(await all());
  tab.close();
}

// CLI apply answers a new cylinder as the store holds it: the body draws
// nothing itself and keeps the colours its line draws in.
function applyAnswersAPartAsStored() {
  const patch = { create: [cylinder('db', 0, 0, 'orders', { strokeColor: '#e03131' })] };
  const [body] = cliOk(['apply', '-', '--session', session], JSON.stringify(patch)).elements;
  assert.deepEqual([body.id, body.strokeColor, body.customData.archdraw.strokeColor], ['db', 'transparent', '#e03131']);
}

async function partIsSetAtCreationOnly() {
  const onEllipse = await mcp.call('create_element', { id: 'e', type: 'ellipse', part: 'cylinder', x: 0, y: 0 });
  assert.equal(onEllipse.isError, true);
  assert.match(onEllipse.text, /rectangle/);
  await mcp.callOk('create_element', service('plain', 0, 0, 'plain'));
  const update = await mcp.call('update_element', { id: 'plain', part: 'queue' });
  assert.equal(update.isError, true);
  assert.match(update.text, /delete the element and create it again/);
  assert.equal((await get('plain')).customData, undefined);
  assert.equal(lineOf(await all(), 'plain').length, 0);
}

// Another type would leave a body that draws nothing and no line.
async function aPartKeepsItsRectangle() {
  await mcp.callOk('create_element', cylinder('db', 0, 0, 'orders'));
  const update = await mcp.call('update_element', { id: 'db', type: 'ellipse' });
  assert.equal(update.isError, true, update.text);
  assert.match(update.text, /delete the element and create it again/);
  assert.equal((await get('db')).type, 'rectangle');
  assertParts(await all());
}

const cases = [
  ['MCP draws a cylinder as one body and one locked line; describe shows the body', mcpCylinderIsOneBodyAndOneLockedLine],
  ['the layout check reports a part once, as its body', layoutCheckSeesOnlyTheBody],
  ['PUT resizing the body refits the stored line and tells the tabs', putResizeRefitsTheLine],
  ['a sync that resized the body gets a fitted line back', syncedResizeRefitsTheLine],
  ['a line the server refits after a sync is not the user\'s change', aSyncTheServerRefitsIsNotTheUsersChange],
  ['a sync that reorders bodies gets their lines moved back beside them', aSyncThatReordersBodiesGetsTheLinesMovedBack],
  ['a line the server moves beside its body drops its old index', aLineTheServerMovesDropsItsIndex],
  ['a part\'s line takes the groups of its body', theLineTakesItsBodysGroups],
  ['the tab-only fill never reaches the store', theTabOnlyFillNeverReachesTheStore],
  ['move, align and a frame move keep the line on the body', moveAlignAndFrameKeepTheLineOnTheBody],
  ['stroke, dash and opacity written to the body show on its line', colorsFollowTheBody],
  ['the agent makes a cylinder\'s fill or stroke transparent', transparentReachesTheLine],
  ['delete, duplicate, restore and import keep one line per body', deleteDuplicateRestoreAndImportKeepOneLinePerBody],
  ['a single create sends the body with its line, in drawing order', singleCreateSendsTheBodyWithItsLine],
  ['CLI apply answers a new part as stored', applyAnswersAPartAsStored],
  ['part is set on a rectangle at creation only', partIsSetAtCreationOnly],
  ['a part keeps its rectangle', aPartKeepsItsRectangle]
];

let failed = 0;
try {
  for (const [name, fn] of cases) {
    await clear();
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      failed++;
      console.log(`not ok - ${name}\n  ${error.stack.split('\n').slice(0, 4).join('\n  ')}`);
    }
  }
} finally {
  await mcp.kill();
  endAll();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
if (failed) {
  console.error(`${failed} part check(s) failed`);
  process.exit(1);
}
console.log('part checks passed');
