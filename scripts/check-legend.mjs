#!/usr/bin/env node
// The legend the canvas server draws under each drawing (task 07). Drives the
// real build: a canvas session started by `dist/bin.js`, `dist/index.js` over
// stdio for the agent's writes, REST for the rest, and a WebSocket client in
// place of a browser tab. HOME points at a sandbox so the session records do
// not touch the user's canvases. The real tab is tests/browser/legend.spec.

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

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-legend-')));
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
      clientInfo: { name: 'archdraw-legend-test', version: '0.0.0' }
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
const revisions = async () => (await api('GET', '/api/elements')).json.revisions;
async function sync(elements, userChangedIds) {
  const res = await api('POST', '/api/elements/sync', { elements, ...(userChangedIds ? { userChangedIds } : {}) });
  assert.equal(res.status, 200, JSON.stringify(res.json));
}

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

const legendOf = el => el.customData?.archdraw?.legendOf;
const legend = (elements, frameId) => elements.filter(el => legendOf(el) === frameId);
// The marks a drawing's legend lists, in its order: one words text per mark.
function entries(elements, frameId) {
  const prefix = `${frameId}~legend~`;
  return legend(elements, frameId)
    .filter(el => el.type === 'text' && el.id.startsWith(prefix) && !el.id.endsWith('~sample'))
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map(el => el.id.slice(prefix.length));
}

const bottomOf = el => {
  if (Array.isArray(el.points) && el.points.length > 0) return el.y + Math.max(...el.points.map(p => p[1]));
  return el.y + (el.height ?? 0);
};

// A legend is locked, in its frame, under everything else in the drawing, and
// inside the frame; it starts with one thin line across the drawing.
function assertLegendPlaced(elements, frameId) {
  const own = legend(elements, frameId);
  assert.ok(own.length > 0, `${frameId} has a legend`);
  const frame = elements.find(el => el.id === frameId);
  const others = elements.filter(el => el.frameId === frameId && !legendOf(el) && el.type !== 'text');
  const drawingBottom = Math.max(...others.map(bottomOf));
  for (const el of own) {
    assert.equal(el.locked, true, `${el.id} is locked`);
    assert.equal(el.frameId, frameId, `${el.id} is in its frame`);
    assert.ok(el.y > drawingBottom, `${el.id} at y ${el.y} is under the drawing (bottom ${drawingBottom})`);
    assert.ok(el.x >= frame.x && el.x + (el.width ?? 0) <= frame.x + frame.width, `${el.id} is inside the frame horizontally`);
    assert.ok(bottomOf(el) <= frame.y + frame.height, `${el.id} is inside the frame: ${bottomOf(el)} > ${frame.y + frame.height}`);
  }
  const rule = own.find(el => el.id === `${frameId}~legend`);
  assert.ok(rule && rule.type === 'line', 'the legend starts with a line');
  assert.ok(own.every(el => el === rule || el.y > rule.y), 'the rows are under the line');
  return own;
}

// What the tab does to the agent's elements before it syncs them back,
// measured in a real browser: a label becomes a bound text with a new id
// right after its box, a labelled box grows taller, Excalidraw 0.18.1 leaves
// a label's frameId null, and free text gets measured.
let labelIds = 0;
function inTabForm(elements) {
  const out = [];
  for (const el of elements) {
    const { label, ...rest } = el;
    const tab = { ...rest };
    if (tab.type === 'text' && !tab.containerId) {
      tab.width = (tab.width ?? 40) + 0.4;
      tab.height = (tab.height ?? 18) + 0.9;
      tab.originalText = tab.text;
    }
    out.push(tab);
    if (label) {
      if (tab.type !== 'arrow') tab.height = Math.max(tab.height ?? 60, 75);
      out.push({
        id: `tab-label-${labelIds++}`, type: 'text', containerId: el.id, frameId: null,
        x: el.x + 20, y: el.y + 20, width: 120, height: 40,
        // The tab wraps a long line in `text` and keeps the line in `originalText`.
        text: label.text.replace(' ', '\n'), originalText: label.text,
        fontSize: label.fontSize, fontFamily: label.fontFamily, textAlign: 'center', verticalAlign: 'middle'
      });
    }
  }
  return out;
}

const S = { strokeWidth: 1, fillStyle: 'solid', roughness: 1, backgroundColor: '#ffffff' };
const frame = (id, x, name = id) => ({ id, type: 'frame', name, x, y: 0, width: 800, height: 300 });
const box = (id, f, x, text, extra = {}) => ({ id, type: 'rectangle', x, y: 120, width: 200, height: 60, frameId: f, strokeColor: '#1e1e1e', text, ...S, ...extra });
const arrow = (id, f, from, to, text, extra = {}) => ({ id, type: 'arrow', x: 0, y: 0, frameId: f, startElementId: from, endElementId: to, strokeColor: '#1e1e1e', endArrowhead: 'arrow', text, ...S, ...extra });
const badge = (id, f, x, text, strokeColor, backgroundColor) => ({ id, type: 'rectangle', x, y: 90, width: 96, height: 30, frameId: f, text, fontSize: 14, strokeColor, backgroundColor, strokeWidth: 1, fillStyle: 'solid', roughness: 1 });

// A NEW box sends a message async to a plain box.
function newAndAsync(f = 'f', x = 0) {
  return [
    frame(f, x, 'Orders'),
    box(`${f}-orders`, f, x + 40, '주문 알림 NEW\nservice · order-api', { strokeColor: '#2f9e44' }),
    box(`${f}-billing`, f, x + 520, 'billing\nservice · billing'),
    arrow(`${f}-paid`, f, `${f}-orders`, `${f}-billing`, '결제 알림\nasync · payment.paid', { strokeStyle: 'dashed' })
  ];
}

const INK = '#1e1e1e';
// The words a legend writes for one entry, and the sample beside them.
const wordsOf = (elements, frameId, kind) => elements.find(el => el.id === `${frameId}~legend~${kind}`)?.text;
const sampleOf = (elements, frameId, kind) => elements.find(el => el.id === `${frameId}~legend~${kind}~sample`);

// Order and payment told apart by fill, as the agent chose for this question.
const MEANINGS = { '#dbe4ff': '주문', '#c3fae8': '결제', '#e9fac8': '알림', '#ffe8cc': '배송' };
function orderAndPayment(f = 'f', x = 0, colors = MEANINGS) {
  return [
    { ...frame(f, x, '주문과 결제'), colors },
    box(`${f}-order`, f, x + 40, '주문 API\nservice · order-api', { backgroundColor: '#dbe4ff' }),
    box(`${f}-pay`, f, x + 520, '결제 API\nservice · payment-api', { backgroundColor: '#c3fae8' }),
    // A cylinder's body is transparent; the fill the reader sees is on its line.
    { id: `${f}-notify`, type: 'rectangle', part: 'cylinder', x: x + 40, y: 260, frameId: f, text: '알림 DB\nDB · Redis', strokeColor: INK, backgroundColor: '#E9FAC8', fillStyle: 'solid' },
    box(`${f}-pg`, f, x + 520, 'PG사\nexternal', { y: 270, backgroundColor: '#e9ecef' }),
    arrow(`${f}-req`, f, `${f}-order`, `${f}-pay`, '결제 요청\nPOST /payments')
  ];
}

// ---- cases ----

async function aDrawingsLegendListsTheFillsItGivesAMeaningOnlyWhileUsed() {
  await mcp.callOk('batch_create_elements', { elements: orderAndPayment() });
  const elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['fill-dbe4ff', 'fill-c3fae8', 'fill-e9fac8'],
    'the fills the drawing uses, in the order the agent gave them: not 배송, which no box uses, nor the PG fill, which has no meaning');
  assert.deepEqual(['dbe4ff', 'c3fae8', 'e9fac8'].map(hex => wordsOf(elements, 'f', `fill-${hex}`)), ['주문', '결제', '알림']);
  for (const hex of ['dbe4ff', 'c3fae8', 'e9fac8']) {
    const sample = sampleOf(elements, 'f', `fill-${hex}`);
    assert.equal(sample.type, 'rectangle', `the ${hex} sample is a box`);
    assert.equal(sample.backgroundColor, `#${hex}`, `the ${hex} sample has that fill`);
    assert.equal(sample.strokeColor, INK, `the ${hex} sample has a black border`);
  }
  assertLegendPlaced(elements, 'f');
  assert.deepEqual(elements.find(el => el.id === 'f').customData?.archdraw?.colors,
    [['#dbe4ff', '주문'], ['#c3fae8', '결제'], ['#e9fac8', '알림'], ['#ffe8cc', '배송']], 'the frame keeps what each fill means, in order');
  // describe_scene says it, so the agent can give a linked drawing the same meanings.
  assert.match(await mcp.callOk('describe_scene', {}), /colors: #dbe4ff 주문, #c3fae8 결제, #e9fac8 알림, #ffe8cc 배송/);
}

async function namedArrowColorsFollowTheVisibleArrows() {
  const drawing = newAndAsync();
  drawing[0].colors = { '#0c8599': '탭 알림', '#dbe4ff': '저장소', '#974b11': '재연결' };
  drawing[2].backgroundColor = '#dbe4ff';
  Object.assign(drawing[3], { strokeColor: '#0C8599', strokeWidth: 4 });
  await mcp.callOk('batch_create_elements', { elements: drawing });
  let elements = await all();
  const labels = () => entries(elements, 'f').map(kind => wordsOf(elements, 'f', kind));
  assert.deepEqual(labels(), ['탭 알림', '저장소', 'added', 'async']);
  const sample = sampleOf(elements, 'f', entries(elements, 'f')[0]);
  assert.deepEqual([sample.type, sample.strokeColor, sample.strokeWidth], ['line', '#0c8599', 4]);
  assertLegendPlaced(elements, 'f');
  await sync(inTabForm(elements), []);
  const recolored = (await all()).map(el => el.id === 'f-paid' ? { ...el, strokeColor: '#974b11' } : el);
  await sync(recolored, ['f-paid']);
  elements = await all();
  assert.deepEqual(labels(), ['저장소', '재연결', 'added', 'async']);
  await mcp.callOk('describe_scene', {});
  await mcp.callOk('update_element', { id: 'f-paid', opacity: 0 });
  elements = await all();
  assert.ok(!labels().includes('재연결'));
}

async function namedArrowColorsSharedWithBoxes() {
  const drawing = orderAndPayment();
  Object.assign(drawing.at(-1), { strokeColor: '#dbe4ff', strokeWidth: 4 });
  await mcp.callOk('batch_create_elements', { elements: drawing });
  const before = await all();
  assert.deepEqual(entries(before, 'f').map(kind => wordsOf(before, 'f', kind)), ['주문', '결제', '알림']);
  assert.equal(sampleOf(before, 'f', entries(before, 'f')[0]).type, 'line');
  await mcp.callOk('delete_element', { id: 'f-req' });
  const after = await all();
  assert.deepEqual(entries(after, 'f'), ['fill-dbe4ff', 'fill-c3fae8', 'fill-e9fac8']);
  assert.equal(sampleOf(after, 'f', 'fill-dbe4ff').type, 'rectangle');
}

async function changingWhatAFillMeansRewritesItsEntry() {
  await mcp.callOk('batch_create_elements', { elements: orderAndPayment() });
  await mcp.callOk('update_element', { id: 'f', colors: { '#c3fae8': '결제 영역', '#dbe4ff': '주문 영역' } });
  let elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['fill-c3fae8', 'fill-dbe4ff'], 'the new order, and 알림 lost its meaning');
  assert.equal(wordsOf(elements, 'f', 'fill-c3fae8'), '결제 영역');
  assert.equal(wordsOf(elements, 'f', 'fill-dbe4ff'), '주문 영역');
  assertLegendPlaced(elements, 'f');
  await mcp.callOk('update_element', { id: 'f', colors: null });
  elements = await all();
  assert.deepEqual(legend(elements, 'f'), [], 'no meanings, no marks: no legend');
  assert.equal(elements.find(el => el.id === 'f').customData?.archdraw?.colors, undefined);
}

async function deletingTheLastBoxOfAFillDropsItsEntry() {
  await mcp.callOk('batch_create_elements', { elements: [
    ...orderAndPayment(),
    box('f-pay2', 'f', 1000, '정산\nservice · settlement', { backgroundColor: '#c3fae8' })
  ] });
  await mcp.callOk('delete_element', { id: 'f-pay' });
  assert.deepEqual(entries(await all(), 'f'), ['fill-dbe4ff', 'fill-c3fae8', 'fill-e9fac8'], 'another box still uses 결제');
  await mcp.callOk('delete_element', { id: 'f-pay2' });
  assert.deepEqual(entries(await all(), 'f'), ['fill-dbe4ff', 'fill-e9fac8'], 'the last 결제 box is gone');
  assert.equal((await all()).some(el => el.id.startsWith('f~legend~fill-c3fae8')), false, 'its sample and words are gone');
  // The user recolours the DB in the tab, then deletes the last 주문 box.
  await sync(inTabForm(await all()), []);
  // The tab's style panel writes the fill onto the body; the server moves it to the line.
  const scene = (await all()).map(el => el.id === 'f-notify' ? { ...el, backgroundColor: '#dbe4ff' } : el);
  await sync(scene, ['f-notify']);
  assert.deepEqual(entries(await all(), 'f'), ['fill-dbe4ff'], 'the recoloured DB now says 주문');
  const gone = new Set(['f-order', 'f-notify', ...scene.filter(el => el.containerId === 'f-order' || el.containerId === 'f-notify').map(el => el.id)]);
  await sync((await all()).filter(el => !gone.has(el.id) && !(el.customData?.archdraw?.decorationOf === 'f-notify')), [...gone]);
  assert.deepEqual(legend(await all(), 'f'), [], 'no box uses a fill with a meaning');
}

// A drawing made before fills had meanings keeps the legend it had: its
// marks, and no entry for a fill nobody named.
async function anExistingDrawingKeepsItsLegend() {
  const old = [
    frame('f', 0, 'Orders'),
    box('f-api', 'f', 40, '주문 API CHANGED\nservice · order-api', { strokeColor: '#1971c2', backgroundColor: '#dbe4ff' }),
    box('f-pay', 'f', 520, '결제 API\nservice · payment-api', { backgroundColor: '#c3fae8' }),
    arrow('f-req', 'f', 'f-api', 'f-pay', '결제 요청 NEW\nPOST /payments', { strokeColor: '#2f9e44' })
  ];
  await mcp.callOk('batch_create_elements', { elements: old });
  await sync(inTabForm(await all()), []);
  assert.deepEqual(entries(await all(), 'f'), ['new', 'changed']);
}

// A changed box keeps its black border and text and carries a badge at its
// top left; a judgment badge sits at its top right. The legend tells them
// apart, and draws a change the way the badge looks.
async function changeBadgesListTheirChangeApartFromJudgmentBadges() {
  const B = (id, x, y, w, text, strokeColor, backgroundColor) =>
    ({ id, type: 'rectangle', x, y, width: w, height: 30, frameId: 'f', text, fontSize: 14, strokeColor, backgroundColor, strokeWidth: 1, fillStyle: 'solid', roughness: 1 });
  await mcp.callOk('batch_create_elements', { elements: [
    ...orderAndPayment('f', 0, { '#dbe4ff': '주문', '#c3fae8': '결제' }),
    B('f-pay-changed', 520, 90, 92, 'CHANGED', '#1971c2', '#d0ebff'),
    B('f-pay-risk', 648, 90, 72, 'RISK', '#e67700', '#fff3bf'),
    B('f-order-new', 40, 90, 72, 'NEW', '#2f9e44', '#d3f9d8'),
    box('f-old', 'f', 1000, '결제 동기화\nservice · payment-sync', { backgroundColor: '#c3fae8', strokeStyle: 'dashed', opacity: 60 }),
    B('f-old-removed', 1000, 90, 92, 'REMOVED', '#e03131', '#ffe3e3'),
    { id: 'f-reason', type: 'text', x: 40, y: 400, frameId: 'f', fontSize: 14, strokeColor: '#e67700', text: 'RISK  결제 API: 결제 승인은 되돌릴 수 없다' }
  ] });
  const elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['fill-dbe4ff', 'fill-c3fae8', 'new', 'changed', 'removed', 'risk']);
  const expect = { new: ['#2f9e44', '#d3f9d8'], changed: ['#1971c2', '#d0ebff'], removed: ['#e03131', '#ffe3e3'], risk: ['#e67700', '#fff3bf'] };
  for (const [kind, [strokeColor, backgroundColor]] of Object.entries(expect)) {
    const sample = sampleOf(elements, 'f', kind);
    assert.deepEqual([sample.strokeColor, sample.backgroundColor, sample.strokeStyle, sample.opacity],
      [strokeColor, backgroundColor, 'solid', 100], `the ${kind} sample looks like its badge`);
  }
  assertLegendPlaced(elements, 'f');
}

// What a fill means belongs to a drawing, and only a mark's own colours are
// the marks'. A wrong map refuses the write and stores nothing.
async function colorsThatAreNotADrawingsOrThatAMarkUsesAreRefused() {
  await mcp.callOk('batch_create_elements', { elements: orderAndPayment() });
  const before = await all();
  const tries = {
    'on a box': [await mcp.call('create_element', { ...box('x', 'f', 40, 'x'), colors: { '#dbe4ff': '주문' } }), /frame/],
    'on a box, by update': [await mcp.call('update_element', { id: 'f-order', colors: { '#dbe4ff': '주문' } }), /frame/],
    'a RISK fill': [await mcp.call('update_element', { id: 'f', colors: { '#FFF3BF': '검토' } }), /RISK/],
    'a NEW fill': [await mcp.call('update_element', { id: 'f', colors: { '#d3f9d8': '신규' } }), /NEW/],
    'the ink': [await mcp.call('update_element', { id: 'f', colors: { '#1e1e1e': '검정' } }), /ink|black|#1e1e1e/i],
    'not a hex colour': [await mcp.call('update_element', { id: 'f', colors: { blue: '주문' } }), /#rrggbb/],
    'no words': [await mcp.call('update_element', { id: 'f', colors: { '#dbe4ff': ' ' } }), /meaning|words/i],
    'two lines by \\r': [await mcp.call('update_element', { id: 'f', colors: { '#dbe4ff': '주문\r결제' } }), /one line/],
    'two lines by U+2028': [await mcp.call('update_element', { id: 'f', colors: { '#dbe4ff': '주문\u2028결제' } }), /one line/],
    'a fill entry\'s id': [await mcp.call('create_element', { ...box('f~legend~fill-dbe4ff', 'f', 40, 'x') }), /legend/]
  };
  for (const [what, [result, says]] of Object.entries(tries)) {
    assert.equal(result.isError, true, `${what} is refused: ${result.text.slice(0, 160)}`);
    assert.match(result.text, says, `${what} says why: ${result.text.slice(0, 200)}`);
  }
  assert.deepEqual(await all(), before, 'nothing was stored');
}

// A file or a tab can bring a frame whose colors no write would take. The
// legend lists none of those: a sample in a mark's colours beside other
// words, or words on two lines, is the confusion the rule prevents.
async function colorsNoWriteWouldTakeGetNoEntry() {
  const colors = [['#d3f9d8', '주문'], ['#ffe3e3', '결제'], ['#dbe4ff', '첫 줄\n둘째 줄'], ['#c3fae8', '정산\r환불'], ['#e9fac8', '알림'], ['#ffe8cc', 'x'.repeat(41)], ['#e9ecef', '   ']];
  const scene = [
    { id: 'f', type: 'frame', name: 'f', x: 0, y: 0, width: 1400, height: 300, customData: { archdraw: { colors } } },
    ...['d3f9d8', 'ffe3e3', 'dbe4ff', 'c3fae8', 'e9fac8', 'ffe8cc', 'e9ecef'].map((hex, i) =>
      ({ id: `b${i}`, type: 'rectangle', x: 40 + i * 220, y: 120, width: 200, height: 60, frameId: 'f', strokeColor: INK, backgroundColor: `#${hex}`, fillStyle: 'solid' }))
  ];
  await sync(scene, []);
  assert.deepEqual(entries(await all(), 'f'), ['fill-e9fac8'], 'through a tab sync');
  // describe_scene shows only meanings a write would take, so the agent can copy them.
  assert.match(await mcp.callOk('describe_scene', {}), /\n\s*colors: #e9fac8 알림\n/);
  await clear();
  const copy = await api('POST', '/api/elements/batch', { elements: scene, copy: true });
  assert.equal(copy.status, 200, JSON.stringify(copy.json));
  assert.deepEqual(entries(await all(), 'f'), ['fill-e9fac8'], 'through an import or a restore');
}

// The meanings travel in a saved file in the order the agent gave them; the
// file sorts the keys of every object.
async function theFillsKeepTheirOrderThroughAFile() {
  await mcp.callOk('batch_create_elements', { elements: orderAndPayment('f', 0, { '#e9fac8': '알림', '#c3fae8': '결제', '#dbe4ff': '주문' }) });
  assert.deepEqual(entries(await all(), 'f'), ['fill-e9fac8', 'fill-c3fae8', 'fill-dbe4ff']);
  await mcp.callOk('export_scene', { filePath: 'meanings.excalidraw' });
  await mcp.callOk('import_scene', { filePath: 'meanings.excalidraw' });
  const elements = await all();
  const copy = elements.find(el => el.type === 'frame' && el.id !== 'f');
  assert.deepEqual(entries(elements, copy.id), ['fill-e9fac8', 'fill-c3fae8', 'fill-dbe4ff'], 'the copy lists them in the same order');
}

// A fill written another way that paints the same colour counts as that
// fill; a fill that is no colour at all is skipped, and later writes go on.
async function fillsAreReadAsTheColourTheyPaint() {
  await mcp.callOk('batch_create_elements', { elements: orderAndPayment() });
  await mcp.callOk('update_element', { id: 'f-order', backgroundColor: '#DBE4FFFF' });
  assert.deepEqual(entries(await all(), 'f'), ['fill-dbe4ff', 'fill-c3fae8', 'fill-e9fac8'], 'an opaque 8-digit fill');
  await mcp.callOk('update_element', { id: 'f', colors: { '#dbe4ff': '주문', '#c3fae8': '결제', '#ddeeff': '배송' } });
  await mcp.callOk('update_element', { id: 'f-pay', backgroundColor: 'rgb(195, 250, 232)' });
  await mcp.callOk('update_element', { id: 'f-pg', backgroundColor: '#DEFf' });
  assert.deepEqual(entries(await all(), 'f'), ['fill-dbe4ff', 'fill-c3fae8', 'fill-ddeeff'], 'an rgb() fill and an opaque 4-digit fill');
  const odd = await api('POST', '/api/elements/batch', { copy: true, elements: [
    { id: 'g', type: 'frame', name: 'g', x: 0, y: 600, width: 800, height: 300, customData: { archdraw: { colors: [['#dbe4ff', '주문']] } } },
    { id: 'g-db', type: 'rectangle', x: 40, y: 700, width: 200, height: 80, frameId: 'g', customData: { archdraw: { part: 'cylinder', backgroundColor: 42 } } },
    { id: 'g-box', type: 'rectangle', x: 300, y: 700, width: 200, height: 60, frameId: 'g', backgroundColor: '#dbe4ff', fillStyle: 'solid' }
  ] });
  assert.equal(odd.status, 200, JSON.stringify(odd.json));
  const moved = await api('PUT', '/api/elements/g-box', { x: 320 });
  assert.equal(moved.status, 200, JSON.stringify(moved.json));
  const copy = (await all()).find(el => el.type === 'frame' && el.name === 'g (복사)')?.id ?? 'g';
  assert.deepEqual(entries(await all(), copy), ['fill-dbe4ff']);
  // A scene can hold a box before its frame.
  await clear();
  await sync([
    { id: 'h-box', type: 'rectangle', x: 40, y: 120, width: 200, height: 60, frameId: 'h', backgroundColor: '#dbe4ff', fillStyle: 'solid' },
    { id: 'h', type: 'frame', name: 'h', x: 0, y: 0, width: 800, height: 300, customData: { archdraw: { colors: [['#dbe4ff', '주문']] } } }
  ], []);
  assert.deepEqual(entries(await all(), 'h'), ['fill-dbe4ff'], 'a box before its frame');
  // An id with "#" reaches its own element, and an update never changes an
  // element's id, so no two frames share one and the legend reads the right one.
  await clear();
  await mcp.callOk('batch_create_elements', { elements: [
    frame('v', 0),
    box('v-box', 'v#2', 1040, '주문 API\nservice · order-api', { backgroundColor: '#dbe4ff' }),
    { ...frame('v#2', 1000), colors: { '#dbe4ff': '주문' } }
  ] });
  assert.deepEqual(entries(await all(), 'v#2'), ['fill-dbe4ff']);
  await mcp.callOk('update_element', { id: 'v#2', name: 'renamed', colors: { '#dbe4ff': '주문 영역' } });
  let elements = await all();
  assert.deepEqual(elements.filter(el => el.type === 'frame').map(el => [el.id, el.name]), [['v', 'v'], ['v#2', 'renamed']], 'the update reached v#2');
  assert.equal(wordsOf(elements, 'v#2', 'fill-dbe4ff'), '주문 영역');
  const put = await api('PUT', '/api/elements/v', { id: 'v#2', name: 'v again' });
  assert.equal(put.status, 200, JSON.stringify(put.json));
  elements = await all();
  assert.deepEqual(elements.filter(el => el.type === 'frame').map(el => el.id), ['v', 'v#2'], 'a body id does not rename the element');
  assert.deepEqual(entries(elements, 'v#2'), ['fill-dbe4ff']);
  // The CLI updates the element it names, whatever id the --set body holds.
  const cli = spawnSync(process.execPath, [binPath, 'update', 'v#2', '--set', JSON.stringify({ id: 'v', colors: { '#dbe4ff': '주문 관리' } }), '--session', session], { cwd: elsewhere, env: baseEnv, encoding: 'utf-8' });
  assert.equal(cli.status, 0, cli.stderr);
  elements = await all();
  assert.equal(wordsOf(elements, 'v#2', 'fill-dbe4ff'), '주문 관리', 'the CLI changed v#2');
  assert.equal(elements.find(el => el.id === 'v').customData?.archdraw?.colors, undefined, 'and left v alone');
}

// A box nobody can see shows no fill.
async function aBoxAtOpacityZeroShowsNoFill() {
  await mcp.callOk('batch_create_elements', { elements: orderAndPayment() });
  await mcp.callOk('update_element', { id: 'f-pay', opacity: 0 });
  assert.deepEqual(entries(await all(), 'f'), ['fill-dbe4ff', 'fill-e9fac8']);
}

// A write that creates, updates and names a wrong fill is refused whole.
async function aRefusedApplyStoresNothing() {
  await mcp.callOk('batch_create_elements', { elements: orderAndPayment() });
  const before = await all();
  const apply = await api('POST', '/api/elements/apply', {
    create: [box('f-new', 'f', 1000, '정산\nservice · settlement', { backgroundColor: '#c3fae8' })],
    update: [{ id: 'f-order', x: 100 }, { id: 'f', colors: { '#fff3bf': '결제' } }]
  });
  assert.equal(apply.status, 400, JSON.stringify(apply.json));
  assert.match(apply.json.error, /RISK/);
  assert.deepEqual(await all(), before, 'nothing was stored');
  // The check reads each element as the write leaves it: a frame turned into a box
  // cannot take colors, a box turned into a frame can.
  const turned = await api('POST', '/api/elements/apply', {
    create: [box('f-new', 'f', 1000, '정산\nservice · settlement')],
    update: [{ id: 'f-order', x: 100 }, { id: 'f', type: 'rectangle', colors: { '#dbe4ff': '주문' } }]
  });
  assert.equal(turned.status, 400, JSON.stringify(turned.json));
  assert.match(turned.json.error, /frame/);
  assert.deepEqual(await all(), before, 'nothing was stored either');
  await mcp.callOk('create_element', { id: 'loose', type: 'rectangle', x: 0, y: 900, width: 400, height: 200, text: 'later a frame' });
  const toFrame = await api('POST', '/api/elements/apply', { update: [{ id: 'loose', type: 'frame', colors: { '#dbe4ff': '주문' } }] });
  assert.equal(toFrame.status, 200, JSON.stringify(toFrame.json));
}

// An element of the user's whose id only looks like a legend piece, as one
// saved before fills had entries, comes back with a restore.
async function anElementNamedLikeALegendPieceComesBackWithARestore() {
  const restore = await api('POST', '/api/elements/batch', { copy: true, replace: true, elements: [
    frame('f', 0), box('f-a', 'f', 40, 'a'), box('f~legend~v2', 'f', 520, 'v2')
  ] });
  assert.equal(restore.status, 200, JSON.stringify(restore.json));
  assert.ok((await all()).some(el => el.id === 'f~legend~v2'), 'the element is back');
}

async function aDrawingsLegendListsOnlyTheMarksItUses() {
  const tab = await listen();
  const text = await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  await sleep(100);
  tab.close();
  const elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['new', 'async']);
  const own = assertLegendPlaced(elements, 'f');
  assert.equal(own.length, 5, 'one line, and a sample and words for each mark');
  for (const kind of ['new', 'async']) {
    const sample = own.find(el => el.id === `f~legend~${kind}~sample`);
    assert.ok(sample, `${kind} has a sample`);
    assert.notEqual(sample.type, 'text', `the ${kind} sample is a shape or a line`);
    assert.equal(sample.label, undefined, 'a sample carries no label');
    assert.equal(own.filter(el => el.containerId === sample.id).length, 0, 'a sample carries no label');
  }
  assert.equal(own.find(el => el.id === 'f~legend~async~sample').strokeStyle, 'dashed');
  assert.equal(own.find(el => el.id === 'f~legend~new~sample').strokeColor, '#2f9e44');
  assert.doesNotMatch(text, /legend/i, 'the agent hears nothing about the legend');
  const sent = tab.messages.flatMap(m => m.element ? [m.element] : m.elements ?? []).filter(legendOf);
  assert.ok(sent.length >= 5, 'the tabs get the legend');
}

async function aSyncThatDeletesTheAsyncArrowDropsItsEntry() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  // One round trip through the tab, then the user deletes the arrow and its label.
  await sync(inTabForm(await all()), []);
  assert.deepEqual(entries(await all(), 'f'), ['new', 'async'], 'the tab form still shows both marks');
  const scene = await all();
  const gone = new Set(['f-paid', ...scene.filter(el => el.containerId === 'f-paid').map(el => el.id)]);
  const tab = await listen();
  await sync(scene.filter(el => !gone.has(el.id)), ['f-paid']);
  await sleep(100);
  tab.close();
  const elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['new']);
  assertLegendPlaced(elements, 'f');
  assert.equal(elements.filter(el => el.id.startsWith('f~legend~async')).length, 0, 'the async sample and words are gone');
  const deleted = tab.messages.filter(m => m.type === 'element_deleted').map(m => m.elementId);
  assert.ok(deleted.includes('f~legend~async') && deleted.includes('f~legend~async~sample'), `the tabs hear the entry go: ${deleted}`);
}

async function aDrawingWithoutMarksHasNoLegend() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      frame('f', 0),
      box('a', 'f', 40, 'orders\nservice · order-api'),
      box('b', 'f', 360, 'billing\nservice · billing'),
      arrow('ab', 'f', 'a', 'b', '결제 요청\nPOST /payments'),
      { id: 'title', type: 'text', x: 40, y: 40, text: 'The proposed flow, for example: checkout', frameId: 'f', fontSize: 22 }
    ]
  });
  assert.deepEqual(legend(await all(), 'f'), []);
}

// The legend the server draws is not the user's change, in the agent's form or
// the tab's, moved by the tab or not: the agent's next write is accepted. A
// box the user moves still is the user's change.
async function theLegendIsNotTheUsersChange() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  const before = await revisions();
  await sync(await all(), []);
  assert.deepEqual(await revisions(), before, 'a sync of the scene as stored changes no revision');
  await mcp.callOk('update_element', { id: 'f-billing', backgroundColor: '#e9ecef' });

  // The tab's form moves the drawing's bottom, so the legend moves.
  const ruleY = (await all()).find(el => el.id === 'f~legend').y;
  await sync(inTabForm(await all()), []);
  assert.notEqual((await all()).find(el => el.id === 'f~legend').y, ruleY, 'the server moved the legend');
  await mcp.callOk('update_element', { id: 'f-billing', backgroundColor: '#ffffff' });

  // A tab that moved the legend, as an older tab that names no user change.
  await sync((await all()).map(el => (legendOf(el) ? { ...el, x: el.x + 30, y: el.y + 30 } : el)));
  assert.equal((await all()).find(el => el.id === 'f~legend').y > ruleY, true);
  await mcp.callOk('update_element', { id: 'f-billing', backgroundColor: '#e9ecef' });

  // An older tab, which names no user change, sends both boxes back shorter.
  // A box's height is the tab's to decide, so only the legend moves.
  const shorter = (await all()).find(el => el.id === 'f~legend').y;
  await sync((await all()).map(el => (el.id === 'f-orders' || el.id === 'f-billing' ? { ...el, height: el.height - 10 } : el)));
  assert.equal((await all()).find(el => el.id === 'f~legend').y, shorter - 10, 'the server moved the legend up');
  await mcp.callOk('update_element', { id: 'f-billing', backgroundColor: '#ffffff' });

  // The user deletes a legend element; the server draws it again.
  await sync((await all()).filter(el => el.id !== 'f~legend~new'), ['f~legend~new']);
  assert.deepEqual(entries(await all(), 'f'), ['new', 'async']);
  await mcp.callOk('update_element', { id: 'f-billing', backgroundColor: '#ffffff' });

  // The check is not blind: a box the user moves refuses the write.
  await sync((await all()).map(el => (el.id === 'f-billing' ? { ...el, x: el.x + 40 } : el)), ['f-billing']);
  const refused = await mcp.call('update_element', { id: 'f-billing', backgroundColor: '#e9ecef' });
  assert.equal(refused.isError, true, `a user's move is still the user's change: ${refused.text}`);
  assert.match(refused.text, /The user changed the drawing "Orders"/);
}

async function theLegendRaisesNoLayoutProblem() {
  const created = await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  assert.doesNotMatch(created, /Layout problems/, `drawing the marks reports nothing about the legend: ${created.slice(0, 600)}`);
  assert.ok(legend(await all(), 'f').length > 0);
  // The legend is in place now; a write beside it reports nothing about it.
  const moved = await mcp.callOk('update_element', { id: 'f-billing', y: 140 });
  assert.doesNotMatch(moved, /Layout problems/);
  const elements = await all();
  assert.deepEqual(findLayoutProblems(elements), [], 'the whole scene, legend included');
  assert.deepEqual(findLayoutProblems(inTabForm(elements)), [], 'and in the tab\'s form');
}

// The samples look like the marks, and the words can say them too. Deleting
// every mark, with the legend still in the scene the tab sends, leaves no
// legend: the legend never finds its own samples.
async function deletingEveryMarkRemovesTheLegend() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      ...newAndAsync(),
      badge('f-risk', 'f', 144, 'RISK · A', '#e67700', '#fff3bf'),
      { id: 'f-info', type: 'text', x: 40, y: 40, text: '2026-12-06 · 5ffc899 · proposed', frameId: 'f', fontSize: 14 }
    ]
  });
  assert.deepEqual(entries(await all(), 'f'), ['new', 'async', 'risk', 'proposed']);
  const unmarked = (await all()).map(el => {
    if (el.id === 'f-orders') return { ...el, label: { ...el.label, text: '주문 알림\nservice · order-api' } };
    if (el.id === 'f-paid') return { ...el, strokeStyle: 'solid', label: { ...el.label, text: '결제 알림\nPOST /paid' } };
    if (el.id === 'f-info') return { ...el, text: '2026-12-06 · 5ffc899', originalText: '2026-12-06 · 5ffc899' };
    return el;
  }).filter(el => el.id !== 'f-risk');
  await sync(unmarked, ['f-orders', 'f-paid', 'f-info', 'f-risk']);
  assert.deepEqual(legend(await all(), 'f'), []);
  // Once more in the tab's form, with a legend copied in from before.
  await clear();
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  const stale = legend(await all(), 'f');
  await sync([...inTabForm(unmarked.filter(el => !legendOf(el))), ...stale], ['f-orders', 'f-paid']);
  assert.deepEqual(legend(await all(), 'f'), []);
}

async function twoDrawingsHaveTheirOwnLegends() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      ...newAndAsync('a', 0),
      frame('b', 1000, 'Billing'),
      box('b-ledger', 'b', 1040, 'ledger\nservice · ledger'),
      badge('b-risk', 'b', 1144, 'RISK · A', '#e67700', '#fff3bf')
    ]
  });
  let elements = await all();
  assert.deepEqual(entries(elements, 'a'), ['new', 'async']);
  assert.deepEqual(entries(elements, 'b'), ['risk']);
  assertLegendPlaced(elements, 'a');
  assertLegendPlaced(elements, 'b');
  assert.ok(legend(elements, 'b').every(el => el.id.startsWith('b~legend')));

  // The user deletes the badge in the tab: only Billing's legend goes.
  await sync(inTabForm(elements).filter(el => el.id !== 'b-risk' && el.containerId !== 'b-risk'), ['b-risk']);
  elements = await all();
  assert.deepEqual(entries(elements, 'a'), ['new', 'async']);
  assert.deepEqual(legend(elements, 'b'), []);
}

async function theSameSceneSyncedTwiceChangesNothingTheSecondTime() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  await sync(inTabForm(await all()), []);
  const scene = await all();
  assert.ok(legend(scene, 'f').length > 0, 'the tab sends the legend back');
  const before = await revisions();
  const tab = await listen();
  await sync(scene, []);
  await sleep(100);
  tab.close();
  assert.deepEqual(tab.messages.map(m => m.type), ['elements_synced'], 'no legend message');
  assert.deepEqual(await revisions(), before, 'no revision changed');
  const rewritten = legend(await all(), 'f').filter(el => el.source !== 'frontend_sync' || el.version !== 1);
  assert.deepEqual(rewritten.map(el => el.id), [], 'the server rewrote no legend element');
}

// The agent sees the drawing without the legend: describe, query, the
// elements resource and the CLI's query leave it out.
async function theAgentWorksAroundTheLegend() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  const scene = await mcp.callOk('describe_scene');
  assert.doesNotMatch(scene, /~legend/, 'describe does not show the legend');
  assert.match(scene, /Total elements: 4\b/, 'nor count it');
  const ids = text => JSON.parse(text).map(el => el.id);
  assert.deepEqual(ids(await mcp.callOk('query_elements', { type: 'rectangle' })), ['f-orders', 'f-billing']);
  assert.deepEqual(ids(await mcp.callOk('query_elements', { filter: { strokeColor: '#2f9e44' } })), ['f-orders']);
  assert.deepEqual(ids(await mcp.callOk('query_elements', { type: 'text' })), []);
  assert.deepEqual(ids(await mcp.callOk('query_elements', { type: 'line' })), []);
  assert.deepEqual(ids(await mcp.callOk('query_elements', {})), ['f', 'f-orders', 'f-billing', 'f-paid']);
  assert.deepEqual(JSON.parse(await mcp.callOk('get_resource', { resource: 'elements' })).elements.map(el => el.id), ['f', 'f-orders', 'f-billing', 'f-paid']);
  assert.deepEqual(cliOk(['query', '--session', session, '--type', 'rectangle']).map(el => el.id), ['f-orders', 'f-billing']);
  assert.deepEqual(cliOk(['query', '--session', session]).map(el => el.id), ['f', 'f-orders', 'f-billing', 'f-paid']);
}

// The canvas draws the legend from the marks, so every write the agent aims
// at a legend element is refused, and nothing of it is stored: change,
// delete, create with its id, group, duplicate, bind an arrow to it, label it.
async function theAgentCannotWriteToTheLegend() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  const before = await all();
  const tries = {
    'change a sample': await mcp.call('update_element', { id: 'f~legend~new~sample', text: 'ghost REMOVED' }),
    'change the line': await mcp.call('update_element', { id: 'f~legend', endArrowhead: 'arrow' }),
    'move a text': await mcp.call('update_element', { id: 'f~legend~new', x: 900 }),
    'unlock it': await mcp.call('unlock_elements', { elementIds: ['f~legend'] }),
    'delete a sample': await mcp.call('delete_element', { id: 'f~legend~async~sample' }),
    'create with its id': await mcp.call('create_element', { id: 'f~legend~new', type: 'rectangle', part: 'cylinder', x: 100, y: 120, frameId: 'f', text: 'my db' }),
    'group it with a box': await mcp.call('group_elements', { elementIds: ['f-orders', 'f~legend~new'] }),
    'duplicate it with a box': await mcp.call('duplicate_elements', { elementIds: ['f-orders', 'f~legend~new'], offsetX: 0, offsetY: 400 }),
    'bind an arrow to it': await mcp.call('create_element', { type: 'arrow', x: 0, y: 0, frameId: 'f', startElementId: 'f-billing', endElementId: 'f~legend~new~sample' })
  };
  for (const [what, result] of Object.entries(tries)) {
    assert.equal(result.isError, true, `${what} is refused: ${result.text.slice(0, 160)}`);
    assert.match(result.text, /legend/, what);
    assert.match(result.text, /change the marks in the drawing/i, `${what} says what to do instead`);
  }
  // MCP drops containerId and bindings; the canvas server refuses them too.
  const label = await api('POST', '/api/elements', { id: 'ghost', type: 'text', x: 40, y: 400, text: 'RISK · A', containerId: 'f~legend~new~sample', frameId: 'f' });
  assert.equal(label.status, 400, JSON.stringify(label.json));
  assert.match(label.json.error, /legend/);
  const rebind = await api('PUT', '/api/elements/f-paid', { endBinding: { elementId: 'f~legend~new~sample', focus: 0, gap: 1 } });
  assert.equal(rebind.status, 400, JSON.stringify(rebind.json));
  const apply = await api('POST', '/api/elements/apply', { update: [{ id: 'f-orders', groupIds: ['g'] }, { id: 'f~legend', groupIds: ['g'] }] });
  assert.equal(apply.status, 400, JSON.stringify(apply.json));
  assert.deepEqual(await all(), before, 'nothing was stored');
}

// An update that would give an element a legend mark is refused before
// anything is stored: the legend fit would take the element as its own piece
// and remove it.
async function anUpdateCannotGiveAnElementALegendMark() {
  await mcp.callOk('batch_create_elements', { elements: [...newAndAsync(), { id: 'loose', type: 'rectangle', x: 1000, y: 60, width: 120, height: 60, text: 'loose box', ...S }] });
  const before = await all();
  const mark = { customData: { archdraw: { legendOf: 'f' } } };
  for (const id of ['f-billing', 'f', 'loose']) {
    const put = await api('PUT', `/api/elements/${id}`, mark);
    assert.equal(put.status, 400, `PUT ${id}: ${JSON.stringify(put.json)}`);
    assert.match(put.json.error, /legend/, `PUT ${id}`);
  }
  const apply = await api('POST', '/api/elements/apply', { update: [{ id: 'f-billing', ...mark }] });
  assert.equal(apply.status, 400, `apply: ${JSON.stringify(apply.json)}`);
  const cli = spawnSync(process.execPath, [binPath, 'update', 'f-billing', '--set', JSON.stringify(mark), '--session', session], { cwd: elsewhere, env: baseEnv, encoding: 'utf-8' });
  assert.notEqual(cli.status, 0, `CLI update --set answered ${cli.stdout}`);
  assert.match(cli.stderr, /legend/, 'CLI update --set says why');
  assert.deepEqual(await all(), before, 'nothing was stored');
}

// Restore and import put back whole drawings. A legend piece in the file is
// left out even when it lost its frame; the server draws the legend again.
async function aLegendPieceThatLostItsFrameIsLeftOutOfARestoreAndAnImport() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  const saved = cliOk(['snapshot', 'save', 'stray', '--force', '--session', session]);
  const snapshot = JSON.parse(fs.readFileSync(saved.path, 'utf-8'));
  snapshot.elements.find(el => el.id === 'f~legend~new').frameId = null;
  fs.writeFileSync(saved.path, JSON.stringify(snapshot));
  const strays = elements => elements.filter(el => legendOf(el) !== undefined && !elements.some(f => f.type === 'frame' && f.id === el.frameId && f.id === legendOf(el)));

  cliOk(['snapshot', 'restore', 'stray', '--session', session]);
  let elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['new', 'async'], 'CLI restore');
  assert.deepEqual(strays(elements).map(el => el.id), [], 'CLI restore leaves no legend piece outside its frame');

  await mcp.callOk('restore_snapshot', { name: 'stray' });
  elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['new', 'async'], 'MCP restore');
  assert.deepEqual(strays(elements).map(el => el.id), [], 'MCP restore leaves no legend piece outside its frame');

  const exported = cliOk(['export', '--session', session]);
  exported.elements.find(el => el.id === 'f~legend~new').frameId = null;
  const file = join(sandbox, 'stray.excalidraw');
  fs.writeFileSync(file, JSON.stringify(exported));
  cliOk(['import', file, '--session', session]);
  elements = await all();
  const frames = elements.filter(el => el.type === 'frame');
  assert.equal(frames.length, 2, 'the import is a copy');
  for (const f of frames) assert.deepEqual(entries(elements, f.id), ['new', 'async'], `import: ${f.id}`);
  assert.deepEqual(strays(elements).map(el => el.id), [], 'the import leaves no legend piece outside its frame');
}

// A restore the canvas refuses leaves the canvas as it was. A frame whose id
// is the shape of a legend id is refused, not dropped.
async function aRefusedRestoreKeepsTheCanvas() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  const saved = cliOk(['snapshot', 'save', 'legacy', '--force', '--session', session]);
  fs.writeFileSync(saved.path, JSON.stringify({
    type: 'excalidraw', version: 2, source: 'excalidraw-architect-snapshot',
    elements: [
      { id: 'doc~legend', type: 'frame', name: 'Legend', x: 0, y: 0, width: 400, height: 200 },
      { id: 'box1', type: 'rectangle', x: 40, y: 40, width: 100, height: 50, frameId: 'doc~legend', strokeColor: '#1e1e1e' }
    ]
  }));
  const before = await all();
  const cli = spawnSync(process.execPath, [binPath, 'snapshot', 'restore', 'legacy', '--session', session], { cwd: elsewhere, env: baseEnv, encoding: 'utf-8' });
  assert.notEqual(cli.status, 0, `CLI restore answered ${cli.stdout}`);
  assert.match(cli.stderr, /doc~legend/, 'CLI restore says why');
  assert.deepEqual(await all(), before, 'the CLI restore kept the canvas');
  const result = await mcp.call('restore_snapshot', { name: 'legacy' });
  assert.equal(result.isError, true, `MCP restore answered ${result.text.slice(0, 160)}`);
  assert.match(result.text, /doc~legend/, 'MCP restore says why');
  assert.deepEqual(await all(), before, 'the MCP restore kept the canvas');
}

// A text bound to a legend element, as a tab may send it, is no mark.
async function aTextBoundToALegendElementIsNoMark() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  await sync([
    ...(await all()),
    { id: 'ghost', type: 'text', containerId: 'f~legend~new~sample', frameId: 'f', x: 40, y: 400, width: 60, height: 20, text: 'RISK · A', originalText: 'RISK · A', fontSize: 14 }
  ], ['ghost']);
  assert.deepEqual(entries(await all(), 'f'), ['new', 'async']);
}

// A copied drawing gets a legend for its own frame, and pieces copied from the
// original's legend go away.
async function aCopiedDrawingGetsItsOwnLegend() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  const original = await all();
  const ids = new Map(original.map(el => [el.id, el.id === 'f' ? 'g' : `${el.id}-copy`]));
  const copy = original.map(el => ({
    ...el,
    id: ids.get(el.id),
    x: el.x + 1000,
    frameId: el.frameId ? ids.get(el.frameId) : el.frameId,
    containerId: el.containerId ? ids.get(el.containerId) : el.containerId
  }));
  await sync([...original, ...copy], copy.map(el => el.id));
  const elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['new', 'async']);
  assert.deepEqual(entries(elements, 'g'), ['new', 'async']);
  assert.equal(elements.filter(el => el.id.endsWith('-copy') && legendOf(el)).length, 0, 'no copied piece is left');
  assertLegendPlaced(elements, 'g');
}

// The agent's own writes refit the legend of the drawing they touch.
async function theAgentsWritesRefitTheLegend() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  await mcp.callOk('delete_element', { id: 'f-paid' });
  assert.deepEqual(entries(await all(), 'f'), ['new'], 'deleting the async arrow');
  await mcp.callOk('update_element', { id: 'f-orders', text: '주문 알림\nservice · order-api' });
  assert.deepEqual(legend(await all(), 'f'), [], 'a label that loses NEW');
  await mcp.callOk('update_element', { id: 'f-billing', text: 'billing CHANGED\nservice · billing' });
  assert.deepEqual(entries(await all(), 'f'), ['changed'], 'a label that gains CHANGED');
  const ruleY = (await all()).find(el => el.id === 'f~legend').y;
  await mcp.callOk('update_element', { id: 'f-billing', y: 300 });
  const elements = await all();
  assert.equal(elements.find(el => el.id === 'f~legend').y, ruleY + 180, 'moving the lowest box down moves the legend');
  assertLegendPlaced(elements, 'f');
}

// Duplicate, snapshot and restore, export and import: each drawing ends up
// with one legend of its own ids, and no copied piece is left.
async function copiesRestoresAndImportsKeepOneLegendPerDrawing() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  const own = elements => {
    const frames = elements.filter(el => el.type === 'frame');
    for (const frame of frames) {
      const pieces = legend(elements, frame.id);
      assert.ok(pieces.every(el => el.id.startsWith(`${frame.id}~legend`) && el.frameId === frame.id), `${frame.id} has only its own legend`);
    }
    assert.equal(elements.filter(legendOf).length, frames.reduce((n, frame) => n + legend(elements, frame.id).length, 0), 'no legend piece is in another frame');
    return frames.map(frame => entries(elements, frame.id));
  };
  // The agent duplicates a box with a mark.
  await mcp.callOk('duplicate_elements', { elementIds: ['f-orders'], offsetX: 0, offsetY: 400 });
  assert.deepEqual(own(await all()), [['new', 'async']], 'after duplicate');

  await mcp.callOk('snapshot_scene', { name: 'legend' });
  await mcp.callOk('restore_snapshot', { name: 'legend' });
  assert.deepEqual(own(await all()), [['new', 'async']], 'after restore');

  await mcp.callOk('export_scene', { filePath: 'legend.excalidraw' });
  await mcp.callOk('import_scene', { filePath: 'legend.excalidraw' });
  const imported = await all();
  assert.equal(imported.filter(el => el.type === 'frame').length, 2, 'the import is a copy');
  assert.deepEqual(own(imported), [['new', 'async'], ['new', 'async']], 'after import');
}

// A contract number starts line 2 (`① async · payment.paid`) and is not part
// of the contract.
async function aContractNumberBeforeAsyncStillSaysAsync() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      frame('f', 0),
      box('a', 'f', 40, 'orders\nservice · order-api'),
      box('b', 'f', 520, 'billing\nservice · billing'),
      arrow('ab', 'f', 'a', 'b', '1. 결제 알림\n① async · payment.paid', { strokeStyle: 'dashed' })
    ]
  });
  assert.deepEqual(entries(await all(), 'f'), ['async']);
}

// `async` on a line of its own, with a delivery property word after it, and
// under it the contract and a fourth line for what was not confirmed: the
// dashed line still reads as asynchronous, not as "see label".
async function asyncOnItsOwnLineStillSaysAsync() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      frame('f', 0),
      box('a', 'f', 40, 'orders\nservice · order-api'),
      box('b', 'f', 520, 'refund events\ntopic · Kafka'),
      box('c', 'f', 1000, 'refunds\nworker · refund-worker'),
      arrow('ab', 'f', 'a', 'b', '환불 발행\nasync · idempotent\n② refunds\nunknown: 재시도 횟수', { strokeStyle: 'dashed' }),
      arrow('bc', 'f', 'b', 'c', '전달\nasync\n② refunds', { strokeStyle: 'dashed' })
    ]
  });
  assert.deepEqual(entries(await all(), 'f'), ['async', 'unknown']);
}

// A sequence diagram's response is dashed and says `return`; the word is the
// legend, so the drawing gets no "see label" row for it.
async function aDashedReturnHasNoEntry() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      frame('f', 0),
      { id: 'ret', type: 'arrow', x: 480, y: 120, points: [[0, 0], [-440, 0]], frameId: 'f', strokeColor: '#1e1e1e', strokeStyle: 'dashed', text: '4. 승인 결과\nreturn · approved' },
      { id: 'numbered', type: 'arrow', x: 480, y: 200, points: [[0, 0], [-440, 0]], frameId: 'f', strokeColor: '#1e1e1e', strokeStyle: 'dashed', text: '6. 결제 성공\n① return · 200 paymentId' }
    ]
  });
  assert.deepEqual(legend(await all(), 'f'), [], 'a dashed arrow that says return has no entry');
  await mcp.callOk('create_element', { id: 'impl', type: 'arrow', x: 40, y: 280, points: [[0, 0], [440, 0]], frameId: 'f', strokeColor: '#1e1e1e', strokeStyle: 'dashed', text: 'implements' });
  assert.deepEqual(entries(await all(), 'f'), ['dashed'], 'another dashed line beside it still gets its row');
}

// A label of spaces only is no label.
async function aDashedArrowLabelledWithSpacesHasNoEntry() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      frame('f', 0),
      { id: 'blank', type: 'arrow', x: 40, y: 120, points: [[0, 0], [200, 0]], frameId: 'f', strokeColor: '#1e1e1e', strokeStyle: 'dashed', text: '   ' }
    ]
  });
  assert.deepEqual(legend(await all(), 'f'), [], 'a dashed arrow labelled with spaces only has no entry');
}

// The tab wraps a long first line in `text` and keeps the line in
// `originalText`. A copy through a file keeps the mark that ends the line.
async function aCopyThroughAFileKeepsAWrappedMark() {
  await mcp.callOk('batch_create_elements', { elements: newAndAsync() });
  await sync(inTabForm(await all()), []);
  const label = (await all()).find(el => el.containerId === 'f-orders');
  assert.equal(label.text.split('\n')[0], '주문', 'the tab wrapped the first line');
  await mcp.callOk('export_scene', { filePath: 'wrapped.excalidraw' });
  const saved = JSON.parse(fs.readFileSync(join(project, 'wrapped.excalidraw'), 'utf-8')).elements;
  assert.equal(saved.find(el => el.id === label.id).originalText, label.originalText, 'the file keeps the line as written');
  await mcp.callOk('import_scene', { filePath: 'wrapped.excalidraw' });
  const elements = await all();
  const copy = elements.find(el => el.type === 'frame' && el.id !== 'f');
  assert.deepEqual(entries(elements, copy.id), ['new', 'async']);
}

// A drawing narrower than one legend entry: the frame grows to hold the
// entry. Laying the legend out again must find it as it is, so a tab that
// sends the scene back unchanged gets nothing rewritten and the saved file
// still matches. Frames of a given width, and frames the server sizes.
async function aNarrowDrawingSyncedUnchangedChangesNothing() {
  const given = [100, 140, 180, 200].flatMap((width, i) => {
    const id = `n${width}`;
    const x = i * 400;
    return [
      { id, type: 'frame', name: id, x, y: 0, width, height: 200 },
      badge(`${id}-risk`, id, x + 40, 'RISK · A', '#e67700', '#fff3bf')
    ];
  });
  await mcp.callOk('batch_create_elements', {
    elements: [
      ...given,
      { id: 'sized', type: 'frame', name: 'sized', x: 1800, y: 0 },
      { ...box('sized-a', 'sized', 1840, 'x NEW', { strokeColor: '#2f9e44' }), y: 40, width: 120 },
      { id: 'sized-info', type: 'text', x: 1840, y: 120, text: 'example: demo', frameId: 'sized', fontSize: 14 },
      { id: 'steps', type: 'frame', name: 'steps', x: 2400, y: 0 },
      { ...box('steps-a', 'steps', 2440, 'parse'), y: 40, width: 100 },
      { ...box('steps-b', 'steps', 2440, 'store'), y: 220, width: 100 },
      arrow('steps-ab', 'steps', 'steps-a', 'steps-b', 'save\nunknown: retried?')
    ]
  });
  await mcp.callOk('export_scene', { filePath: 'narrow.excalidraw' });
  const saved = (await api('GET', '/api/save-state')).json.drawings;
  assert.ok(saved.every(d => d.state === 'saved'), JSON.stringify(saved));
  const before = await all();
  const tab = await listen();
  await sync(before, []);
  await sleep(100);
  tab.close();
  assert.deepEqual(tab.messages.map(m => `${m.type} ${m.element?.id ?? m.elementId ?? ''}`.trim()), ['elements_synced'], 'no legend message');
  assert.deepEqual((await api('GET', '/api/save-state')).json.drawings, saved, 'every drawing is still saved');
}

// planLegends run on its own result plans nothing (after the review's
// fuzz-plan.mjs): frames of any width, at fractional x.
async function planningAgainOnItsOwnResultPlansNothing() {
  const { planLegends, legendPlanIsEmpty } = await import(pathToFileURL(join(repoRoot, 'dist', 'core', 'legend.js')).href);
  const apply = (store, plan) => {
    for (const id of plan.remove) store.delete(id);
    for (const el of plan.elements) store.set(el.id, { ...store.get(el.id), ...el });
    for (const [id, geometry] of plan.frames) Object.assign(store.get(id), geometry);
  };
  const LABELS = ['orders NEW\nservice · order-api', 'billing CHANGED\nservice · billing', 'old REMOVED\nservice · old',
    'orders\nservice · order-api\nunknown: owner', 'pay\nno test: retry', 'AGENT · A', 'RISK · B', 'DEFECT · C'];
  const TEXTS = ['2026-12-06 · abc · proposed', '2026-12-06 · abc · example: checkout', 'unknown: who calls this', 'no test: timeout'];
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pick = list => list[Math.floor(rnd() * list.length)];
  const rewritten = [];
  for (let run = 0; run < 2000; run++) {
    const store = new Map();
    const fx = pick([0, 0.4, 100.5, -33.3]);
    store.set('f', { id: 'f', type: 'frame', x: fx, y: 0, width: pick([150, 180, 200, 240, 280, 400, 800, 1200]), height: pick([200, 300, 600]) });
    const n = 1 + Math.floor(rnd() * 5);
    for (let i = 0; i < n; i++) {
      store.set(`b${i}`, { id: `b${i}`, type: 'rectangle', frameId: 'f', x: fx + 40, y: 40 + i * pick([90, 180, 77.5]), width: pick([96, 120, 200]), height: 60, label: { text: pick(LABELS) }, strokeStyle: pick(['solid', 'dashed']) });
    }
    if (rnd() < 0.6) store.set('t', { id: 't', type: 'text', frameId: 'f', x: fx + 40, y: 10, text: pick(TEXTS), fontSize: 14 });
    if (rnd() < 0.6) store.set('a', { id: 'a', type: 'arrow', frameId: 'f', x: fx + 40, y: 70, points: [[0, 0], [0, 110]], strokeStyle: pick(['solid', 'dashed']), label: { text: pick(['call\nasync · x', 'implements', 'call REMOVED', 'call\nPOST /x']) } });
    apply(store, planLegends(store));
    const again = planLegends(store);
    if (!legendPlanIsEmpty(again)) rewritten.push(`run ${run}: ${[...again.elements.map(el => el.id), ...again.remove, ...again.frames.keys()].join(', ')}`);
  }
  assert.deepEqual(rewritten.slice(0, 5), [], `${rewritten.length} of 2000 scenes planned again`);
}

// The legend is laid out for the frame's size and never holds the frame at
// its old width. A width still never cuts a member off.
async function theAgentCanNarrowADrawingWithALegend() {
  await mcp.callOk('batch_create_elements', {
    elements: [frame('f', 0), box('f-a', 'f', 40, 'orders NEW\nservice · order-api', { strokeColor: '#2f9e44' })]
  });
  assert.equal(legend(await all(), 'f').find(el => el.id === 'f~legend').width, 720);
  await mcp.callOk('update_element', { id: 'f', width: 300 });
  let elements = await all();
  assert.equal(elements.find(el => el.id === 'f').width, 300);
  assertLegendPlaced(elements, 'f');
  await mcp.callOk('update_element', { id: 'f', x: 100, width: 290 });
  elements = await all();
  assert.deepEqual([elements.find(el => el.id === 'f').x, elements.find(el => el.id === 'f').width], [100, 290], 'moved and narrowed at once');
  assertLegendPlaced(elements, 'f');
  await mcp.callOk('update_element', { id: 'f', width: 100 });
  const orders = (await all()).find(el => el.id === 'f-a');
  assert.equal((await all()).find(el => el.id === 'f').width, orders.x + orders.width + 40 - 100, 'the box stays inside');
}

// The user nudges the frame and puts it back, and the tab grows a labelled
// box, so the server moves the legend down and grows the frame in that sync.
// That growth is not the user's change. A frame the user really moves is.
async function aFrameTheLegendGrowsInASyncIsNotTheUsersChange() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      { id: 'f', type: 'frame', name: 'Flow', x: 100, y: 100 },
      { ...box('f-a', 'f', 140, 'pay NEW', { strokeColor: '#2f9e44' }), y: 140 }
    ]
  });
  const before = (await all()).find(el => el.id === 'f');
  // The tab grew the box by more than the frame's margin.
  await sync(inTabForm(await all()).map(el => (el.id === 'f-a' ? { ...el, height: 120 } : el)), ['f', 'f-a']);
  assert.ok((await all()).find(el => el.id === 'f').height > before.height, 'the legend grew the frame in the sync');
  const written = await mcp.call('update_element', { id: 'f-a', backgroundColor: '#e9ecef' });
  assert.equal(written.isError, false, `the agent may still write: ${written.text.slice(0, 200)}`);

  await sync((await all()).map(el => (el.id === 'f' ? { ...el, x: el.x + 40 } : el)), ['f']);
  const refused = await mcp.call('update_element', { id: 'f-a', backgroundColor: '#ffffff' });
  assert.equal(refused.isError, true, 'a frame the user moves is the user\'s change');
  assert.match(refused.text, /The user changed the drawing "Flow"/);
}

const ruleBelow = (elements, frameId, bottom, what) => {
  const rule = elements.find(el => el.id === `${frameId}~legend`);
  assert.ok(rule, `${frameId} has a legend`);
  assert.ok(rule.y > bottom, `the legend line at y ${rule.y} is under ${what} (bottom ${bottom})`);
};

// The legend goes under what the drawing shows: a box the user turned, a
// diamond the tab grows to hold its label, and an arrow's label that hangs
// below its line, as the agent wrote it and as the tab sends it back.
async function theLegendGoesUnderATurnedBox() {
  await mcp.callOk('batch_create_elements', {
    elements: [frame('f', 0), box('f-a', 'f', 40, 'orders NEW\nservice', { strokeColor: '#2f9e44' }), box('f-r', 'f', 400, 'rotated')]
  });
  await sync((await all()).map(el => (el.id === 'f-r' ? { ...el, angle: Math.PI / 2 } : el)), ['f-r']);
  const turned = (await all()).find(el => el.id === 'f-r');
  ruleBelow(await all(), 'f', turned.y + turned.height / 2 + turned.width / 2, 'the box turned upright');
}

async function theLegendGoesUnderADiamondTheTabGrows() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      { id: 'f', type: 'frame', name: 'Flow', x: 0, y: 0, width: 600, height: 300 },
      { id: 'd', type: 'diamond', x: 100, y: 120, width: 200, height: 60, frameId: 'f', strokeColor: '#1e1e1e', text: '결제 승인?\namount > 0\nno test: zero', ...S }
    ]
  });
  // A real tab grows this diamond to 150 high.
  ruleBelow(await all(), 'f', 120 + 150, 'the diamond the tab grows');
}

async function theLegendGoesUnderAnArrowLabel() {
  const text = '1. 결제 완료 이벤트 전송 NEW\nasync · payment.completed\nretry 3x exponential\ntimeout 5000ms\nunknown: idempotency key\nno test: dlq path';
  await mcp.callOk('batch_create_elements', {
    elements: [
      { id: 'f', type: 'frame', name: 'Seq', x: 40, y: 40, width: 700, height: 340 },
      { id: 'ar', type: 'arrow', x: 80, y: 200, points: [[0, 0], [320, 0]], frameId: 'f', strokeStyle: 'dashed', strokeColor: '#1e1e1e', fontSize: 16, text }
    ]
  });
  // A real tab lays this label out 129.6 high, centred on the line.
  const labelBottom = 200 + 129.6 / 2;
  ruleBelow(await all(), 'f', labelBottom, 'the arrow label as the agent wrote it');
  // The tab's form: a bound text with the size the tab measured. Its own y is
  // not where the tab draws it, so it is left at 0.
  const scene = (await all()).map(({ label, ...el }) => el);
  scene.push({ id: 'ar-label', type: 'text', containerId: 'ar', frameId: 'f', x: 0, y: 0, width: 220, height: 129.6, text, originalText: text, fontSize: 16, fontFamily: 5, textAlign: 'center', verticalAlign: 'middle' });
  await sync(scene, []);
  ruleBelow(await all(), 'f', labelBottom, 'the arrow label as the tab sends it');
}

// The agent deletes a box or an arrow the tab has synced. Its label, a bound
// text, stays in the store with nothing to label: it is no mark and does not
// hold the legend down.
async function aLabelLeftWithoutItsBoxIsNotRead() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      { id: 'f', type: 'frame', name: 'F', x: 0, y: 0, width: 800, height: 550 },
      box('a', 'f', 40, 'orders'),
      box('b', 'f', 520, 'billing NEW', { strokeColor: '#2f9e44' }),
      arrow('ar', 'f', 'a', 'b', 'call\nunknown: retry'),
      { ...box('low', 'f', 40, 'example: demo'), y: 380 },
      { ...box('low2', 'f', 300, 'proposed'), y: 380 }
    ]
  });
  // A real tab gives a label its box's frameId.
  await sync(inTabForm(await all()).map(el => (el.containerId ? { ...el, frameId: 'f' } : el)), []);
  assert.deepEqual(entries(await all(), 'f'), ['new', 'unknown']);
  await mcp.callOk('delete_element', { id: 'ar' });
  assert.deepEqual(entries(await all(), 'f'), ['new'], 'the arrow\'s mark goes with it');
  await mcp.callOk('delete_element', { id: 'low' });
  await mcp.callOk('delete_element', { id: 'low2' });
  const elements = await all();
  assert.deepEqual(entries(elements, 'f'), ['new'], 'the labels left behind are no marks');
  ruleBelow(elements, 'f', 195, 'billing');
  assert.ok(elements.find(el => el.id === 'f~legend').y < 380, 'the labels left behind do not hold the legend down');
  await mcp.callOk('delete_element', { id: 'b' });
  assert.deepEqual(legend(await all(), 'f'), [], 'with the NEW box gone, no legend');
}

// A real tab gives a label its box's frameId, and keeps it when the agent
// moves the box into another drawing. The label goes with its box: a later
// write to that drawing keeps the mark.
async function aLabelGoesWithItsBoxIntoAnotherDrawing() {
  await mcp.callOk('batch_create_elements', {
    elements: [
      { id: 'A', type: 'frame', name: 'A', x: 0, y: 0, width: 400, height: 300 },
      box('b', 'A', 40, 'orders NEW\nservice · orders', { strokeColor: '#2f9e44' }),
      { id: 'B', type: 'frame', name: 'B', x: 500, y: 0, width: 400, height: 300 },
      box('c', 'B', 540, 'billing\nservice · billing')
    ]
  });
  const tabForm = inTabForm(await all());
  const frameOf = new Map(tabForm.map(el => [el.id, el.frameId]));
  await sync(tabForm.map(el => (el.containerId ? { ...el, frameId: frameOf.get(el.containerId) } : el)), []);
  await mcp.callOk('update_element', { id: 'b', frameId: 'B', x: 540, y: 200 });
  assert.deepEqual([entries(await all(), 'A'), entries(await all(), 'B')], [[], ['new']], 'the mark moved with the box');
  await mcp.callOk('update_element', { id: 'c', backgroundColor: '#e9ecef' });
  assert.deepEqual(entries(await all(), 'B'), ['new'], 'a write to B keeps it');
  const written = await mcp.call('update_element', { id: 'B~legend~new', x: 600 });
  assert.doesNotMatch(written.text, /TypeError|Cannot destructure/);
  // Deleting A takes the label that still names A (as on main); B's legend follows.
  await mcp.callOk('delete_element', { id: 'A' });
  const elements = await all();
  assert.equal(elements.some(el => el.containerId === 'b'), false, 'the label went with frame A');
  assert.deepEqual(legend(elements, 'B'), [], 'B lists no mark its boxes lost');
}

async function changeBadgesCheckTheRoutedArrowBeforeWriting() {
  const edge = (id, end) => ({
    id, type: 'arrow', x: 0, y: 0, start: { id: 'a' }, end: { id: end }, points: [[0, 0], [100, 0]]
  });
  await mcp.callOk('batch_create_elements', { elements: [
    box('a', null, 40, '주문', { y: 0 }), frame('f', 360), box('b', 'f', 480, '결제', { y: 0 }),
    arrow('ab', null, 'a', 'b')
  ] });
  const before = await all();
  const apply = patch => api('POST', '/api/elements/apply', patch);
  for (const patch of [
    { create: [edge('ac', 'c'), box('c', null, 900, '저장소')], update: [{ id: 'ac', change: 'NEW' }] },
    { create: [{ id: 'g', type: 'frame', x: 800, y: 0 }, box('c', 'g', 900, '저장소', { y: 0 }), edge('ac', 'c')],
      update: [{ id: 'g', y: 0 }, { id: 'ac', change: 'NEW' }] },
    { update: [{ id: 'b', y: 160 }, { id: 'ab', change: 'NEW' }] },
    { update: [{ id: 'b', y: -80 }, { id: 'f', y: 80 }, { id: 'ab', change: 'NEW' }] },
    { update: [{ id: 'f', y: 160 }, { id: 'ab', change: 'NEW' }] }
  ]) {
    const refused = await apply(patch);
    assert.equal(refused.status, 400, JSON.stringify(refused.json));
    assert.match(refused.json.error, /horizontal/);
    assert.deepEqual(await all(), before, 'a refused change leaves no new elements or moved endpoints');
  }
  await mcp.callOk('update_element', { id: 'ab', change: 'NEW' });
  await mcp.callOk('update_element', { id: 'ab', change: null });
  await mcp.callOk('update_element', { id: 'b', y: 160 });
  const aligned = await apply({ update: [{ id: 'b', y: 0 }, { id: 'ab', change: 'NEW' }] });
  assert.equal(aligned.status, 200, JSON.stringify(aligned.json));
  assert.ok((await all()).some(el => el.customData?.archdraw?.annotationOf === 'ab'));
}

async function changeBadgesCannotBeForgedOrBound() {
  await mcp.callOk('create_element', box('a', null, 40, '주문'));
  const before = await all();
  const mark = { customData: { archdraw: { annotationOf: 'a' } } };
  const changed = box('b', null, 480, '결제', { change: 'NEW' });
  for (const [method, suffix, body] of [
    ['PUT', '/a', mark],
    ['POST', '', { ...changed, ...mark }],
    ['POST', '/apply', { create: [changed], update: [{ id: 'a', ...mark }] }],
    ['POST', '/batch', { elements: [changed, { id: 'ab', type: 'arrow', x: 0, y: 0, end: { id: 'b~change~0' } }] }],
    ['POST', '/apply', { create: [changed], update: [{ id: 'a', containerId: 'b~change~0~text' }] }],
    ['POST', '/apply', { create: [changed], update: [{ id: 'a', boundElements: [{ id: 'b~change~0~text', type: 'text' }] }] }],
    ['POST', '/apply', { create: [changed], update: [{ id: 'a', frameId: 'b~change~0' }] }]
  ]) {
    const refused = await api(method, '/api/elements' + suffix, body);
    assert.equal(refused.status, 400, JSON.stringify(refused.json));
    assert.match(refused.json.error, /change badge/);
    assert.deepEqual(await all(), before);
  }
}

async function ordinaryIdsCanStillBeBound() {
  const id = 'a~change~0';
  await mcp.callOk('batch_create_elements', { elements: [
    box('a', null, 40, '주문', { change: 'NEW' }), box(id, null, 480, '결제'), arrow('ab', null, 'a', id)
  ] });
  await mcp.callOk('create_element', arrow('ba', null, id, 'a'));
  const elements = await all();
  assert.equal(elements.find(el => el.id === id).label.text, '결제');
  assert.equal(elements.find(el => el.id === 'ab').end.id, id);
  assert.equal(elements.find(el => el.id === 'ba').start.id, id);
}

async function changeBadgesUseTheRenamedBoundLabel() {
  await sync([
    { id: 'calls', type: 'arrow', x: 100, y: 200, points: [[0, 0], [420, 0]], boundElements: [{ type: 'text', id: 'label' }] },
    { id: 'label', type: 'text', x: 220, y: 180, text: '결제 요청', originalText: '결제 요청', containerId: 'calls' }
  ], []);
  const patch = name => JSON.stringify({ update: [
    { id: 'label', text: '결제 취소' }, { id: 'calls', change: [{ name, kind: 'NEW' }] }
  ] });
  const args = ['apply', '--session', session, '-'];
  const before = await all();
  const refused = spawnSync(process.execPath, [binPath, ...args], {
    cwd: elsewhere, env: baseEnv, encoding: 'utf-8', input: patch('결제 요청')
  });
  assert.equal(refused.status, 1, refused.stdout);
  assert.match(refused.stderr, /결제 요청/);
  assert.deepEqual(await all(), before, 'a badge naming the old operation must not store the rename');

  cliOk(args, patch('결제 취소'));
  const els = await all();
  assert.equal(els.find(el => el.id === 'label').originalText, '결제 취소');
  assert.deepEqual(els.find(el => el.id === 'calls').customData.archdraw.change, [{ name: '결제 취소', kind: 'NEW' }]);
  assert.equal(els.filter(el => el.type === 'rectangle' && el.customData?.archdraw?.annotationOf === 'calls').length, 1);
}

async function changeBadgesRejectDirectMetadata() {
  const operation = { name: '결제 요청', kind: 'NEW' };
  const raw = { customData: { archdraw: { change: [operation, operation] } } };
  const calls = { id: 'calls', type: 'arrow', x: 100, y: 200, points: [[0, 0], [420, 0]], label: { text: operation.name } };
  await mcp.callOk('create_element', { ...calls, id: 'existing', text: operation.name });
  const before = await all();
  for (const [method, suffix, body] of [
    ['POST', '', { ...calls, ...raw }],
    ['POST', '/batch', { elements: [{ ...calls, ...raw }] }],
    ['POST', '/apply', { create: [{ ...calls, ...raw }] }],
    ['PUT', '/existing', raw],
    ['POST', '/apply', { create: [calls], update: [{ id: 'existing', ...raw }] }]
  ]) {
    const refused = await api(method, '/api/elements' + suffix, body);
    assert.equal(refused.status, 400, JSON.stringify(refused.json));
    assert.match(refused.json.error, /customData\.archdraw\.change/);
    assert.deepEqual(await all(), before);
  }
}

async function duplicatingAnOperationKeepsOneLabelOnEachArrow() {
  const text = '주문 생성 · 주문 취소\nPOST /orders';
  await sync([
    { id: 'calls', type: 'arrow', x: 100, y: 200, points: [[0, 0], [420, 0]],
      boundElements: [{ type: 'text', id: 'label' }],
      customData: { archdraw: { change: [{ name: '주문 취소', kind: 'NEW' }] } } },
    { id: 'label', type: 'text', x: 220, y: 180, text, originalText: text, containerId: 'calls' }
  ], []);
  await mcp.callOk('duplicate_elements', { elementIds: ['label', 'calls'], offsetX: 0, offsetY: 180 });
  const els = await all();
  assert.deepEqual(els.filter(el => el.containerId === 'calls').map(el => el.id), ['label']);
  const copy = els.find(el => el.type === 'arrow' && el.id !== 'calls');
  assert.equal(copy.label.text, text);
  for (const id of ['calls', copy.id]) {
    assert.equal(els.filter(el => el.type === 'rectangle' && el.customData?.archdraw?.annotationOf === id).length, 1);
  }
}

async function operationBadgesFollowTheirTarget() {
  const labels = '주문 생성 · 주문 취소\nPOST /orders\nDELETE /orders/:id';
  const cancel = { name: '주문 취소', kind: 'NEW' };
  const create = { name: '주문 생성', kind: 'REMOVED' };
  const badges = (els, id) => els.filter(el => el.type === 'rectangle' && el.customData?.archdraw?.annotationOf === id);
  await mcp.callOk('batch_create_elements', { elements: [
    frame('f', 0), box('api', 'f', 40, '주문 API'),
    box('db', 'f', 550, '주문 저장소', { part: 'cylinder', height: 80, change: 'CHANGED' }),
    arrow('a', 'f', 'api', 'db', labels, { change: [cancel] })
  ] });
  let els = await all();
  assert.deepEqual(entries(els, 'f'), ['new', 'changed']);
  assert.equal(badges(els, 'a').length, 1);
  assert.equal(badges(els, 'db').length, 1);
  assert.equal(els.find(el => el.id === 'db').customData.archdraw.part, 'cylinder');
  assert.equal(els.find(el => el.id === 'a').label.text, labels);
  assert.match(await mcp.callOk('describe_scene', {}), /"name":"주문 취소"/);
  await mcp.callOk('update_element', { id: 'a', change: [create, cancel] });
  els = await all();
  assert.equal(badges(els, 'a').length, 2);
  assert.deepEqual(entries(els, 'f'), ['new', 'changed', 'removed']);
  for (const bad of [
    { change: [cancel, cancel] }, { change: [cancel], text: '주문 취소 · 주문 취소' },
    { change: [{ name: 'POST /orders', kind: 'NEW' }] }, { change: 'NEW' }
  ]) {
    assert.equal((await mcp.call('update_element', { id: 'a', ...bad })).isError, true);
    assert.deepEqual(await all(), els);
  }
  const rejected = await api('POST', '/api/elements/apply', {
    create: [box('skip', 'f', 80, 'skip')], update: [{ id: 'a', change: [{ name: 'missing', kind: 'NEW' }] }]
  });
  assert.equal(rejected.status, 400);
  assert.deepEqual(await all(), els);
  await mcp.callOk('snapshot_scene', { name: 'badges' });
  await clear();
  await mcp.callOk('restore_snapshot', { name: 'badges' });
  assert.equal(badges(await all(), 'a').length, 2);
  await mcp.callOk('export_scene', { filePath: 'badges.excalidraw' });
  await mcp.callOk('import_scene', { filePath: 'badges.excalidraw' });
  els = await all();
  const copy = els.find(el => el.type === 'frame' && el.id !== 'f');
  const copiedArrow = els.find(el => el.type === 'arrow' && el.frameId === copy.id);
  assert.equal(badges(els, copiedArrow.id).length, 2);
  assert.equal(badges(els, 'a').length, 2);
  assert.deepEqual(entries(els, copy.id), ['new', 'changed', 'removed']);
  await mcp.callOk('update_element', { id: 'a', change: null });
  await mcp.callOk('update_element', { id: 'db', change: null });
  els = await all();
  assert.equal(els.find(el => el.id === 'db').customData.archdraw.part, 'cylinder');
  assert.equal(badges(els, 'a').length + badges(els, 'db').length, 0);
  assert.deepEqual(entries(els, 'f'), []);
  await mcp.callOk('create_element', box('loose', null, 40, '단계', { y: 540, change: 'NEW' }));
  await mcp.callOk('duplicate_elements', { elementIds: ['loose'], offsetX: 300, offsetY: 0 });
  await mcp.callOk('delete_element', { id: 'loose' });
  els = await all();
  const duplicate = els.find(el => el.label?.text === '단계');
  assert.equal(badges(els, duplicate.id).length, 1);
  assert.equal(badges(els, 'loose').length, 0);
}

async function riskStaysOnItsTarget() {
  const reason = '기존 카드 값은 복구할 수 없습니다';
  const words = (els, id) => els.filter(el => el.type === 'text' && el.customData?.archdraw?.annotationOf === id)
    .map(el => el.text).sort();
  await mcp.callOk('batch_create_elements', { elements: [
    frame('f', 0), box('db', 'f', 240, '카드 저장소', { part: 'cylinder', height: 80, change: 'CHANGED', risk: ` ${reason} ` })
  ] });
  let els = await all();
  assert.deepEqual(words(els, 'db'), ['CHANGED', 'RISK', reason]);
  assert.deepEqual(entries(els, 'f'), ['changed', 'risk']);
  assert.equal(els.find(el => el.id === 'db').customData.archdraw.risk, reason);
  assert.ok((await mcp.callOk('describe_scene', {})).includes(`risk: "${reason}"`));
  await mcp.callOk('update_element', { id: 'db', risk: 'NEW' });
  els = await all();
  assert.deepEqual(words(els, 'db'), ['CHANGED', 'NEW', 'RISK']);
  assert.deepEqual(entries(els, 'f'), ['changed', 'risk'], 'a risk sentence cannot create a legend entry');
  await mcp.callOk('update_element', { id: 'db', change: null });
  assert.deepEqual(entries(await all(), 'f'), ['risk']);

  cliOk(['apply', '--session', session, '-'], JSON.stringify({ update: [{ id: 'db', change: 'REMOVED', risk: reason }] }));
  await mcp.callOk('snapshot_scene', { name: 'risks' });
  await clear();
  await mcp.callOk('restore_snapshot', { name: 'risks' });
  assert.deepEqual(words(await all(), 'db'), ['REMOVED', 'RISK', reason]);
  await mcp.callOk('export_scene', { filePath: 'risks.excalidraw' });
  await mcp.callOk('import_scene', { filePath: 'risks.excalidraw' });
  els = await all();
  const copy = els.find(el => el.id !== 'db' && el.customData?.archdraw?.part === 'cylinder');
  assert.deepEqual(words(els, copy.id), ['REMOVED', 'RISK', reason]);
  assert.deepEqual(entries(els, copy.frameId), ['removed', 'risk']);
  await mcp.callOk('update_element', { id: 'db', risk: null });
  els = await all();
  assert.equal(els.find(el => el.id === 'db').customData.archdraw.part, 'cylinder');
  assert.deepEqual(words(els, 'db'), ['REMOVED']);
  assert.deepEqual(entries(els, 'f'), ['removed']);
  await mcp.callOk('delete_element', { id: copy.id });
  assert.deepEqual(words(await all(), copy.id), []);
}

async function importingALooseRiskLeavesRoomForItsSentence() {
  const risk = '기존 카드 값은 복구할 수 없습니다';
  await mcp.callOk('create_element', box('db', null, 400, '결제수단 저장소', { risk, change: 'CHANGED' }));
  await mcp.callOk('export_scene', { filePath: 'loose-risk.excalidraw' });
  await mcp.callOk('import_scene', { filePath: 'loose-risk.excalidraw' });
  const els = await all();
  const copy = els.find(el => el.id !== 'db' && el.customData?.archdraw?.risk === risk);
  const note = els.find(el => el.text === risk && el.frameId === copy.frameId);
  assert.ok(copy.frameId && note.x >= copy.x + copy.width);
  assert.deepEqual(findLayoutProblems(els), []);
}

async function riskOnADuplicatedArrowKeepsOneLabel() {
  const risk = '환불은 되돌릴 수 없습니다';
  const label = '환불 처리\nPOST /refunds';
  await mcp.callOk('create_element', {
    id: 'refund', type: 'arrow', x: 100, y: 180, points: [[0, 0], [460, 0]], text: label, risk
  });
  assert.ok((await all()).some(el => el.text === risk));
  const tab = inTabForm(await all());
  const bound = tab.find(el => el.containerId === 'refund');
  tab.find(el => el.id === 'refund').boundElements = [{ id: bound.id, type: 'text' }];
  await sync(tab, []);
  await mcp.callOk('duplicate_elements', { elementIds: [bound.id, 'refund'], offsetX: 0, offsetY: 180 });
  const els = await all();
  assert.deepEqual(els.filter(el => el.containerId === 'refund').map(el => el.id), [bound.id]);
  const copy = els.find(el => el.type === 'arrow' && el.id !== 'refund');
  assert.equal(copy.label.text, label);
  for (const id of ['refund', copy.id]) {
    assert.equal(els.filter(el => el.text === risk && el.customData?.archdraw?.annotationOf === id).length, 1);
  }
}

async function riskDetailsRequireASummaryBeforeWriting() {
  const risk = '같은 주문이 두 번 결제될 수 있습니다';
  const riskDetail = '재시도할 때만 발생합니다.\nPayments.ts:42';
  const store = box('store', null, 240, '저장소');
  const invalid = await mcp.call('create_element', { ...store, riskDetail });
  assert.equal(invalid.isError, true);
  assert.deepEqual(await all(), []);
  await mcp.callOk('batch_create_elements', { elements: [{ ...store, risk, riskDetail }] });
  assert.ok((await mcp.callOk('describe_scene', {})).includes(`riskDetail: ${JSON.stringify(riskDetail)}`));
  const before = await all();
  for (const update of [
    { riskDetail: '  \n ' }, { riskDetail: 7 }, { risk: null, riskDetail },
    { customData: { archdraw: { riskDetail } } }
  ]) {
    assert.equal((await api('PUT', '/api/elements/store', update)).status, 400);
  }
  const refused = await api('POST', '/api/elements/apply', {
    create: [{ ...store, id: 'other' }], update: [{ id: 'store', risk: null }, { id: 'store', riskDetail }]
  });
  assert.equal(refused.status, 400);
  const imported = await api('POST', '/api/elements/batch', {
    copy: true, elements: [{ ...store, id: 'other', customData: { archdraw: { risk: ' ' } }, riskDetail }]
  });
  assert.equal(imported.status, 400, 'a detail needs a visible summary in an imported file too');
  assert.deepEqual(await all(), before);
  await mcp.callOk('duplicate_elements', { elementIds: ['store'], offsetX: 500, offsetY: 0 });
  const next = '중복 처리 조건을 확인합니다.';
  cliOk(['apply', '--session', session, '-'], JSON.stringify({ update: [{ id: 'store', riskDetail: next }] }));
  const targets = (await all()).filter(el => el.customData?.archdraw?.risk === risk);
  assert.equal(targets.find(el => el.id === 'store').riskDetail, next);
  assert.equal(targets.find(el => el.id !== 'store').riskDetail, riskDetail);
}

async function invalidRisksLeaveTheDrawingAlone() {
  const risk = '삭제한 값은 복구할 수 없습니다';
  await mcp.callOk('batch_create_elements', { elements: [
    frame('f', 0), box('a', 'f', 40, '주문', { risk })
  ] });
  const before = await all();
  for (const bad of ['', '  ', 'a\nb', 'a\r', 'a\u2028b', 1, { summary: risk }]) {
    assert.equal((await mcp.call('update_element', { id: 'a', risk: bad })).isError, true);
  }
  const raw = { customData: { archdraw: { risk } } };
  const create = [box('b', 'f', 480, '결제', { risk })];
  const note = before.find(el => el.text === risk);
  for (const [method, suffix, body] of [
    ['POST', '', { ...create[0], ...raw }],
    ['PUT', '/a', raw],
    ['PUT', '/a', { type: 'text' }],
    ['PUT', '/' + note.id, { text: '다른 내용' }],
    ['DELETE', '/' + note.id],
    ['POST', '/batch', { elements: [...create, { id: 't', type: 'text', x: 0, y: 0, text: '메모', risk }] }],
    ['POST', '/apply', { create, update: [{ id: 'f', risk }] }],
    ['POST', '/apply', { create, update: [{ id: 'a', containerId: 'b~risk~0~summary' }] }]
  ]) {
    const refused = await api(method, '/api/elements' + suffix, body);
    assert.equal(refused.status, 400, JSON.stringify(refused.json));
    assert.deepEqual(await all(), before);
  }
}

const cases = [
  ['named arrow colors follow the visible arrows', namedArrowColorsFollowTheVisibleArrows],
  ['named arrow colors shared with boxes appear once', namedArrowColorsSharedWithBoxes],
  ['risk details require a summary before writing', riskDetailsRequireASummaryBeforeWriting],
  ['risk follows the target independently of changes and survives restore and import', riskStaysOnItsTarget],
  ['an imported loose risk has room in its new frame', importingALooseRiskLeavesRoomForItsSentence],
  ['risk and the bound label follow a duplicated arrow', riskOnADuplicatedArrowKeepsOneLabel],
  ['invalid risks and writes to generated text are refused before storage', invalidRisksLeaveTheDrawingAlone],
  ['change badges use the renamed bound label in apply', changeBadgesUseTheRenamedBoundLabel],
  ['change badges reject direct metadata', changeBadgesRejectDirectMetadata],
  ['change badges check the routed arrow before writing', changeBadgesCheckTheRoutedArrowBeforeWriting],
  ['change badges cannot be forged or bound', changeBadgesCannotBeForgedOrBound],
  ['ordinary ids resembling change badges can still be bound', ordinaryIdsCanStillBeBound],
  ['operation badges follow their target through edits, copies and files', operationBadgesFollowTheirTarget],
  ['duplicating an operation with its label keeps one label on each arrow', duplicatingAnOperationKeepsOneLabelOnEachArrow],
  ['a drawing\'s legend lists the fills it gives a meaning, only while a box uses them', aDrawingsLegendListsTheFillsItGivesAMeaningOnlyWhileUsed],
  ['changing what a fill means rewrites its entry', changingWhatAFillMeansRewritesItsEntry],
  ['deleting the last box of a fill drops its entry', deletingTheLastBoxOfAFillDropsItsEntry],
  ['an existing drawing keeps its legend', anExistingDrawingKeepsItsLegend],
  ['change badges list their change apart from judgment badges', changeBadgesListTheirChangeApartFromJudgmentBadges],
  ['colors that are not a drawing\'s, or that a mark uses, are refused', colorsThatAreNotADrawingsOrThatAMarkUsesAreRefused],
  ['colors no write would take get no entry', colorsNoWriteWouldTakeGetNoEntry],
  ['the fills keep their order through a file', theFillsKeepTheirOrderThroughAFile],
  ['a box at opacity 0 shows no fill', aBoxAtOpacityZeroShowsNoFill],
  ['fills are read as the colour they paint', fillsAreReadAsTheColourTheyPaint],
  ['a refused apply stores nothing', aRefusedApplyStoresNothing],
  ['an element named like a legend piece comes back with a restore', anElementNamedLikeALegendPieceComesBackWithARestore],
  ['a drawing\'s legend lists only the marks it uses', aDrawingsLegendListsOnlyTheMarksItUses],
  ['a sync that deletes the async arrow drops its entry', aSyncThatDeletesTheAsyncArrowDropsItsEntry],
  ['a drawing without marks has no legend', aDrawingWithoutMarksHasNoLegend],
  ['the legend the server draws is not the user\'s change', theLegendIsNotTheUsersChange],
  ['the legend raises no layout problem', theLegendRaisesNoLayoutProblem],
  ['deleting every mark removes the legend', deletingEveryMarkRemovesTheLegend],
  ['two drawings have their own legends', twoDrawingsHaveTheirOwnLegends],
  ['the same scene synced twice changes nothing the second time', theSameSceneSyncedTwiceChangesNothingTheSecondTime],
  ['the agent works around the legend', theAgentWorksAroundTheLegend],
  ['a copied drawing gets its own legend', aCopiedDrawingGetsItsOwnLegend],
  ['the agent\'s writes refit the legend', theAgentsWritesRefitTheLegend],
  ['duplicate, restore and import keep one legend per drawing', copiesRestoresAndImportsKeepOneLegendPerDrawing],
  ['a contract number before async still says async', aContractNumberBeforeAsyncStillSaysAsync],
  ['async on its own line, with a property word, still says async', asyncOnItsOwnLineStillSaysAsync],
  ['a dashed arrow labelled with spaces has no entry', aDashedArrowLabelledWithSpacesHasNoEntry],
  ['a dashed return has no entry', aDashedReturnHasNoEntry],
  ['a copy through a file keeps a wrapped mark', aCopyThroughAFileKeepsAWrappedMark],
  ['a narrow drawing synced unchanged changes nothing', aNarrowDrawingSyncedUnchangedChangesNothing],
  ['planning again on its own result plans nothing', planningAgainOnItsOwnResultPlansNothing],
  ['the agent can narrow a drawing with a legend', theAgentCanNarrowADrawingWithALegend],
  ['a frame the legend grows in a sync is not the user\'s change', aFrameTheLegendGrowsInASyncIsNotTheUsersChange],
  ['the legend goes under a turned box', theLegendGoesUnderATurnedBox],
  ['the legend goes under a diamond the tab grows', theLegendGoesUnderADiamondTheTabGrows],
  ['the legend goes under an arrow label', theLegendGoesUnderAnArrowLabel],
  ['a label left without its box is not read', aLabelLeftWithoutItsBoxIsNotRead],
  ['a label goes with its box into another drawing', aLabelGoesWithItsBoxIntoAnotherDrawing],
  ['the agent cannot write to the legend', theAgentCannotWriteToTheLegend],
  ['a text bound to a legend element is no mark', aTextBoundToALegendElementIsNoMark],
  ['an update cannot give an element a legend mark', anUpdateCannotGiveAnElementALegendMark],
  ['a legend piece that lost its frame is left out of a restore and an import', aLegendPieceThatLostItsFrameIsLeftOutOfARestoreAndAnImport],
  ['a refused restore keeps the canvas', aRefusedRestoreKeepsTheCanvas]
];
// LEGEND_CASES=<substring> runs only the cases whose name contains it.
const only = process.env.LEGEND_CASES;

let failed = 0;
try {
  for (const [name, fn] of cases) {
    if (only && !name.includes(only)) continue;
    await clear();
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      failed++;
      console.log(`not ok - ${name}\n  ${error.stack.split('\n').slice(0, 12).join('\n  ')}`);
    }
  }
} finally {
  await mcp.kill();
  endAll();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
if (failed) {
  console.error(`${failed} legend check(s) failed`);
  process.exit(1);
}
console.log('legend checks passed');
