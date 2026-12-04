#!/usr/bin/env node
// PR 04 check in a real browser tab. The unit check's fake tab cannot show
// what a real Excalidraw tab does to the elements it receives (labels become
// bound texts, arrows move a pixel, centered text slides) before it syncs them
// back. This drives the real MCP stdio server (dist/index.js), so the base
// revisions flow exactly as they do for an agent, and a headless Chromium tab
// that syncs after every agent write.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/04/tab-check.mjs <out dir>
//
// Part 1. With the tab open and syncing, the agent writes the same drawing
//         again and again (label, move, resize, text, delete, create, arrow,
//         align, frame move, second drawing) without reading it. No write may
//         be refused.
// Part 2. The user drags box N and edits its label in the tab. The agent's
//         next write to that drawing is refused, a write to the other drawing
//         is not, and after describe_scene the write goes through with the
//         user's position and label kept.
// Writes result.json and screenshots (*.png) into <out dir>. Exit code 1 on a
// failed expectation.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const out = path.resolve(process.argv[2] ?? 'tab-check-out');
fs.mkdirSync(out, { recursive: true });
const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-tab04-')));
const project = path.join(sandbox, 'proj');
fs.mkdirSync(path.join(project, '.git'), { recursive: true });
const env = { ...process.env, HOME: sandbox, LOG_LEVEL: 'error' };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

class Mcp {
  constructor() {
    this.child = spawn(process.execPath, [path.join(repo, 'dist', 'index.js')], { cwd: project, env, stdio: ['pipe', 'pipe', 'pipe'] });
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
      const timer = setTimeout(() => reject(new Error(`MCP ${method} timed out`)), 30000);
      this.pending.set(id, message => { clearTimeout(timer); resolve(message); });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }
  async init() {
    await this.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'archdraw-tab-check', version: '0.0.0' } });
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  }
  async call(name, args = {}) {
    const response = await this.request('tools/call', { name, arguments: args });
    if (response.error) throw new Error(`${name}: ${JSON.stringify(response.error)}`);
    return { isError: response.result.isError === true, text: response.result.content.map(c => c.text ?? '').join('\n') };
  }
}

const F1 = [
  { id: 'F1', type: 'frame', name: '주문 흐름', x: 0, y: 0, width: 1100, height: 620 },
  { id: 'A', type: 'rectangle', x: 40, y: 80, width: 200, height: 60, frameId: 'F1', text: '주문 서비스가 결제 요청을 받아 검증한다', backgroundColor: '#a5d8ff', fillStyle: 'solid' },
  { id: 'B', type: 'rectangle', x: 400, y: 80, width: 200, height: 60, frameId: 'F1', text: 'billing', backgroundColor: '#b2f2bb', fillStyle: 'solid' },
  { id: 'E', type: 'ellipse', x: 40, y: 260, width: 200, height: 60, frameId: 'F1', text: 'users' },
  { id: 'D', type: 'diamond', x: 400, y: 250, width: 200, height: 80, frameId: 'F1', text: 'ok?' },
  { id: 'T1', type: 'text', x: 40, y: 440, frameId: 'F1', text: 'left note' },
  { id: 'T2', type: 'text', x: 500, y: 20, frameId: 'F1', text: '주문 흐름 제목', textAlign: 'center' },
  { id: 'AB', type: 'arrow', x: 240, y: 110, frameId: 'F1', startElementId: 'A', endElementId: 'B', text: 'pays' },
  { id: 'ED', type: 'arrow', x: 240, y: 290, frameId: 'F1', startElementId: 'E', endElementId: 'D', elbowed: true },
  { id: 'EL', type: 'arrow', x: 700, y: 100, frameId: 'F1', points: [[0, 0], [120, 90]], elbowed: true },
  { id: 'LN', type: 'line', x: 700, y: 400, frameId: 'F1', points: [[0, 0], [160, 0]] }
];
const F2 = [
  { id: 'F2', type: 'frame', name: '정산', x: 1300, y: 0, width: 600, height: 300 },
  { id: 'C', type: 'rectangle', x: 1340, y: 80, width: 200, height: 60, frameId: 'F2', text: 'ledger' }
];

const result = { part1: [], part2: {}, syncs: 0 };
const mcp = new Mcp();
let browser;
let page;
try {
  await mcp.init();
  const started = await mcp.call('session_start', { projectPath: project });
  assert.equal(started.isError, false, started.text);
  const url = started.text.match(/https?:\/\/127\.0\.0\.1:\d+/)?.[0];
  assert.ok(url, `session URL in: ${started.text}`);

  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('console', m => { if (process.env.TAB_DEBUG) console.log('[tab]', m.text()); });
  page.on('response', r => { if (r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST') result.syncs++; });
  await page.goto(url);
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await syncButton.waitFor({ state: 'visible', timeout: 60000 });
  while (!(await syncButton.isEnabled())) await sleep(200);

  const drawn = await mcp.call('batch_create_elements', { elements: [...F1, ...F2] });
  assert.equal(drawn.isError, false, drawn.text);
  const viewport = await mcp.call('set_viewport', { zoom: 1, offsetX: 0, offsetY: 0 });
  assert.equal(viewport.isError, false, viewport.text);

  const canvas = await page.locator('canvas.interactive').boundingBox();
  const toScreen = (x, y) => ({ x: canvas.x + x, y: canvas.y + y });
  const idle = { x: canvas.x + canvas.width - 250, y: canvas.y + canvas.height - 160 };

  // A user who has clicked once and moves the mouse: the tab syncs 1200 ms
  // after its last onChange, which carries the agent's write in tab form. The
  // tab applies a write only after new font glyphs load, and applying it
  // cancels a pending sync, so wait a moment first and move again until a
  // sync goes out.
  async function tabSyncs() {
    const before = result.syncs;
    await sleep(1000);
    const deadline = Date.now() + 12000;
    while (result.syncs === before && Date.now() < deadline) {
      await page.mouse.click(idle.x, idle.y);
      for (let i = 0; i < 4; i++) { await page.mouse.move(idle.x - i * 4, idle.y - i * 3); await sleep(40); }
      const until = Date.now() + 2500;
      while (result.syncs === before && Date.now() < until) await sleep(100);
    }
    await sleep(300);
    if (process.env.TAB_DEBUG && result.syncs === before) console.log('no sync; banner:', await page.evaluate(() => document.querySelector('.scene-load-status')?.textContent ?? 'none'));
    return result.syncs > before;
  }

  assert.ok(await tabSyncs(), 'the tab synced the first drawing');
  await page.screenshot({ path: path.join(out, 'part1-start.png') });

  const writes = [
    ['update_element', { id: 'B', text: 'billing v2' }, 'label of B'],
    ['update_element', { id: 'A', x: 80 }, 'move A'],
    ['update_element', { id: 'A', width: 260, height: 80 }, 'resize labelled A'],
    ['update_element', { id: 'T1', text: 'left note v2' }, 'free text'],
    ['update_element', { id: 'T2', text: '주문 흐름 제목 v2' }, 'centered text'],
    ['delete_element', { id: 'E' }, 'delete labelled ellipse'],
    ['create_element', { id: 'N', type: 'rectangle', x: 400, y: 460, width: 200, height: 60, frameId: 'F1', text: 'notifier' }, 'create box'],
    ['batch_create_elements', { elements: [{ id: 'NB', type: 'arrow', x: 500, y: 460, frameId: 'F1', startElementId: 'N', endElementId: 'B', text: 'notifies' }] }, 'create bound arrow'],
    ['align_elements', { elementIds: ['B', 'D'], alignment: 'left' }, 'align'],
    ['update_element', { id: 'F1', x: 40 }, 'move frame'],
    ['update_element', { id: 'C', text: 'ledger v2' }, 'second drawing'],
    ['update_element', { id: 'B', backgroundColor: '#ffec99' }, 'color of B']
  ];
  for (const [tool, args, what] of writes) {
    const answer = await mcp.call(tool, args);
    const synced = await tabSyncs();
    result.part1.push({ what, tool, refused: answer.isError, tabSyncedAfter: synced, text: answer.isError ? answer.text : undefined });
  }
  await page.screenshot({ path: path.join(out, 'part1-end.png') });

  // Part 2: the user moves N and rewrites its label in the tab. N has no
  // arrow across its lower left, where the double click lands.
  const scene = async () => (await (await fetch(`${url}/api/elements`)).json()).elements;
  const n = (await scene()).find(el => el.id === 'N');
  const centre = toScreen(n.x + n.width / 2, n.y + n.height / 2);
  await page.mouse.click(idle.x, idle.y);
  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(centre.x + i * 6, centre.y + i * 4); await sleep(20); }
  await page.mouse.up();
  await page.mouse.dblclick(centre.x + 60 - 60, centre.y + 40 + 15);
  await page.locator('textarea.excalidraw-wysiwyg').waitFor({ timeout: 5000 });
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('사용자가 고친 알림 서비스');
  await page.keyboard.press('Escape');
  await page.mouse.click(idle.x, idle.y);
  const syncsBefore = result.syncs;
  const deadline = Date.now() + 8000;
  while (result.syncs === syncsBefore && Date.now() < deadline) await sleep(100);
  await sleep(2000);
  const userN = (await scene()).find(el => el.id === 'N');
  const userLabel = (await scene()).find(el => el.type === 'text' && el.containerId === 'N');
  result.part2.userN = { x: userN.x, y: userN.y, label: userLabel?.originalText ?? userLabel?.text, movedBy: [userN.x - n.x, userN.y - n.y] };
  await page.screenshot({ path: path.join(out, 'part2-user-edit.png') });

  const refused = await mcp.call('update_element', { id: 'B', text: 'billing v3' });
  result.part2.writeAfterUserEdit = { refused: refused.isError, text: refused.text.slice(0, 400) };
  const other = await mcp.call('update_element', { id: 'C', text: 'ledger v3' });
  result.part2.writeToOtherDrawing = { refused: other.isError, text: other.isError ? other.text : undefined };
  const described = await mcp.call('describe_scene');
  result.part2.describeOk = !described.isError;
  const retried = await mcp.call('update_element', { id: 'B', text: 'billing v3' });
  result.part2.writeAfterRead = { refused: retried.isError, text: retried.isError ? retried.text : undefined };
  await tabSyncs();
  const finalScene = await scene();
  const finalN = finalScene.find(el => el.id === 'N');
  const labelOf = id => {
    const text = finalScene.find(el => el.type === 'text' && el.containerId === id);
    return text?.originalText ?? text?.text ?? finalScene.find(el => el.id === id)?.label?.text;
  };
  result.part2.final = { N: { x: finalN.x, y: finalN.y, label: labelOf('N') }, B: labelOf('B'), C: labelOf('C') };
  await page.screenshot({ path: path.join(out, 'part2-final.png') });

  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2) + '\n');

  for (const write of result.part1) {
    assert.equal(write.refused, false, `part 1 "${write.what}" was refused: ${write.text}`);
    assert.equal(write.tabSyncedAfter, true, `part 1 "${write.what}": the tab did not sync, so the case proves nothing`);
  }
  assert.notDeepEqual(result.part2.userN.movedBy, [0, 0], 'the user drag moved N');
  assert.equal(result.part2.userN.label, '사용자가 고친 알림 서비스', 'the user label edit reached the server');
  assert.equal(result.part2.writeAfterUserEdit.refused, true, 'the write after the user edit is refused');
  assert.match(result.part2.writeAfterUserEdit.text, /The user changed the drawing "주문 흐름"/);
  assert.equal(result.part2.writeToOtherDrawing.refused, false, 'the untouched drawing takes the write');
  assert.equal(result.part2.writeAfterRead.refused, false, 'after describe_scene the write goes through');
  assert.deepEqual(result.part2.final.N, { x: userN.x, y: userN.y, label: '사용자가 고친 알림 서비스' }, 'N keeps the user position and label');
  assert.equal(result.part2.final.B, 'billing v3');
  console.log(`ok: part 1 ${result.part1.length} writes, 0 refused; part 2 refused once, then accepted after describe_scene (${result.syncs} tab syncs)`);
} catch (error) {
  await page?.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {});
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await mcp.call('session_end', {}).catch(() => {});
  mcp.child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
