// THROWAWAY prototype: how to draw the mono gray second line of a box (and of
// an arrow label) with what the MCP tools accept today. Drives the real MCP
// stdio server (dist/index.js) and the canvas server it spawns, plus a real
// Chromium tab. Prints one JSON result per variant and saves screenshots.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path, { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO = process.env.REPO ?? '/Users/leejuo/Desktop/project/excalidraw-architect';
const NODE_MODULES = '/Users/leejuo/Desktop/project/excalidraw-architect-pr02/node_modules';
const OUT = path.dirname(new URL(import.meta.url).pathname);
const SHOTS = join(OUT, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const { chromium } = await import(pathToFileURL(join(NODE_MODULES, 'playwright', 'index.mjs')).href);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-proto02-')));
const project = join(sandbox, 'project');
fs.mkdirSync(join(project, '.git'), { recursive: true });

class Mcp {
  constructor() {
    const env = { ...process.env, HOME: sandbox, LOG_LEVEL: 'error' };
    delete env.PORT;
    this.child = spawn(process.execPath, [join(REPO, 'dist', 'index.js')], { cwd: project, env, stdio: ['pipe', 'pipe', 'pipe'] });
    this.id = 1; this.pending = new Map(); let buf = '';
    this.child.stdout.on('data', c => {
      buf += c; const lines = buf.split('\n'); buf = lines.pop();
      for (const l of lines.filter(Boolean)) { const m = JSON.parse(l); this.pending.get(m.id)?.(m); this.pending.delete(m.id); }
    });
    this.child.stderr.on('data', () => {});
  }
  req(method, params = {}) {
    const id = this.id++;
    return new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error(`${method} timeout`)), 30000);
      this.pending.set(id, m => { clearTimeout(t); res(m); });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }
  async init() {
    await this.req('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'proto', version: '0' } });
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  }
  async call(name, args = {}) {
    const r = await this.req('tools/call', { name, arguments: args });
    const text = r.result?.content?.map(c => c.text ?? '').join('\n') ?? JSON.stringify(r.error);
    if (r.result?.isError || r.error) throw new Error(`${name}: ${text}`);
    return text;
  }
}

const mcp = new Mcp();
await mcp.init();
const started = await mcp.call('session_start', { projectPath: project });
const url = started.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
const api = async (method, route, body) => {
  const r = await fetch(url + route, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return r.json();
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1900, height: 1000 } });
await page.goto(url);
await page.waitForSelector('.excalidraw');
await sleep(1500);
const PROBE = `(() => { const root = document.querySelector('.excalidraw'); const key = Object.keys(root).find(k => k.startsWith('__reactFiber$')); let f = root[key];
  for (let i = 0; f && i < 200; i++, f = f.return) { const s = f.stateNode; if (s && typeof s === 'object' && s.scene && typeof s.scene.getNonDeletedElements === 'function') { window.__exApp = s; return true; } } return false; })()`;
await page.evaluate(PROBE);
const tabEls = () => page.evaluate(() => window.__exApp.scene.getNonDeletedElements().map(e => ({
  id: e.id, type: e.type, x: Math.round(e.x), y: Math.round(e.y), w: Math.round(e.width), h: Math.round(e.height),
  text: e.text, fontSize: e.fontSize, fontFamily: e.fontFamily, color: e.strokeColor, containerId: e.containerId, groupIds: e.groupIds,
  start: e.startBinding?.elementId, end: e.endBinding?.elementId, points: e.points
})));
const viewport = () => page.evaluate(() => ({ sx: window.__exApp.state.scrollX, sy: window.__exApp.state.scrollY, z: window.__exApp.state.zoom.value }));
async function toScreen(x, y) {
  const v = await viewport();
  const box = await page.locator('canvas.excalidraw__canvas.interactive, canvas.interactive').first().boundingBox();
  return [box.x + (x + v.sx) * v.z, box.y + (y + v.sy) * v.z];
}

// --- variants, written only with fields ElementSchema keeps -------------------
const MONO = 'comic shanns', GRAY = '#868e96';
const NAME = '주문 알림', SUB = 'service · order-api', LONG_SUB = 'service · OrderEventPublisher';
const V = {
  // A: one bound label, two lines. One font, one color.
  A: (x, y) => [{ id: 'A', type: 'rectangle', x, y, width: 200, height: 60, text: `${NAME}\n${SUB}`, fillStyle: 'solid', backgroundColor: '#ffffff' }],
  // A-long: the same with a long code name
  AL: (x, y) => [{ id: 'AL', type: 'rectangle', x, y, width: 200, height: 60, text: `${NAME}\n${LONG_SUB}`, fillStyle: 'solid', backgroundColor: '#ffffff' }],
  // B: no bound label; two free texts placed inside, all three grouped
  B: (x, y) => [
    { id: 'B', type: 'rectangle', x, y, width: 200, height: 60, fillStyle: 'solid', backgroundColor: '#ffffff', groupIds: ['gB'] },
    { id: 'B-name', type: 'text', x: x + 14, y: y + 9, text: NAME, fontSize: 16, groupIds: ['gB'] },
    { id: 'B-sub', type: 'text', x: x + 14, y: y + 35, text: SUB, fontSize: 14, fontFamily: MONO, strokeColor: GRAY, groupIds: ['gB'] }
  ],
  // B0: B without the group
  B0: (x, y) => [
    { id: 'B0', type: 'rectangle', x, y, width: 200, height: 60, fillStyle: 'solid', backgroundColor: '#ffffff' },
    { id: 'B0-name', type: 'text', x: x + 14, y: y + 9, text: NAME, fontSize: 16 },
    { id: 'B0-sub', type: 'text', x: x + 14, y: y + 35, text: SUB, fontSize: 14, fontFamily: MONO, strokeColor: GRAY }
  ],
  // BL: B with the long code name
  BL: (x, y) => [
    { id: 'BL', type: 'rectangle', x, y, width: 200, height: 60, fillStyle: 'solid', backgroundColor: '#ffffff', groupIds: ['gBL'] },
    { id: 'BL-name', type: 'text', x: x + 14, y: y + 9, text: NAME, fontSize: 16, groupIds: ['gBL'] },
    { id: 'BL-sub', type: 'text', x: x + 14, y: y + 35, text: LONG_SUB, fontSize: 14, fontFamily: MONO, strokeColor: GRAY, groupIds: ['gBL'] }
  ],
  // C: bound label for the name, a grouped free mono line below it
  C: (x, y) => [
    { id: 'C', type: 'rectangle', x, y, width: 200, height: 60, text: NAME, fillStyle: 'solid', backgroundColor: '#ffffff', groupIds: ['gC'] },
    { id: 'C-sub', type: 'text', x: x + 14, y: y + 38, text: SUB, fontSize: 14, fontFamily: MONO, strokeColor: GRAY, groupIds: ['gC'] }
  ]
};
const COLS = { A: 0, AL: 1, B: 2, B0: 3, BL: 4, C: 5 };
const els = [];
for (const [k, col] of Object.entries(COLS)) els.push(...V[k](340 + col * 250, 160));
// arrows: target boxes on a second row; label variants
els.push(
  { id: 'T1', type: 'rectangle', x: 340, y: 400, width: 200, height: 60, text: 'payment', fillStyle: 'solid', backgroundColor: '#ffffff' },
  { id: 'T2', type: 'rectangle', x: 860, y: 400, width: 200, height: 60, text: 'pg', fillStyle: 'solid', backgroundColor: '#ffffff' },
  { id: 'T3', type: 'rectangle', x: 340, y: 640, width: 200, height: 60, text: 'billing', fillStyle: 'solid', backgroundColor: '#ffffff' },
  { id: 'T4', type: 'rectangle', x: 860, y: 640, width: 200, height: 60, text: 'ledger', fillStyle: 'solid', backgroundColor: '#ffffff' }
);
const arrows = [
  // AA: bound two-line arrow label
  { id: 'AA', type: 'arrow', x: 0, y: 0, startElementId: 'T1', endElementId: 'T2', text: '결제 요청\nPOST /payments' },
  // AB: bound first line + free mono line under the arrow, grouped with the arrow
  { id: 'AB', type: 'arrow', x: 0, y: 0, startElementId: 'T3', endElementId: 'T4', text: '정산 요청', groupIds: ['gAB'] }
];

const t0 = Date.now();
await mcp.call('batch_create_elements', { elements: els });
await mcp.call('batch_create_elements', { elements: arrows });
// the agent does not know the routed path; it reads it back to place AB's second line
const ab = JSON.parse((await api('GET', '/api/elements/AB')).element ? JSON.stringify((await api('GET', '/api/elements/AB')).element) : '{}');
const last = ab.points.at(-1);
const midX = ab.x + last[0] / 2, midY = ab.y + last[1] / 2;
await mcp.call('batch_create_elements', { elements: [
  { id: 'AB-sub', type: 'text', x: midX - 50, y: midY + 14, text: 'POST /settlements', fontSize: 14, fontFamily: MONO, strokeColor: GRAY, groupIds: ['gAB'] }
] });
await sleep(2500);
await page.screenshot({ path: join(SHOTS, '1-drawn.png') });

const result = { stored: {}, tab: {}, after: {} };
const pick = (list, ids) => Object.fromEntries(list.filter(e => ids.includes(e.id) || ids.includes(e.containerId)).map(e => [e.containerId ? `${e.containerId}#label` : e.id, e]));
const ALL = ['A', 'AL', 'B', 'B-name', 'B-sub', 'B0', 'B0-sub', 'BL', 'BL-sub', 'C', 'C-sub', 'AA', 'AB', 'AB-sub'];
result.tab.drawn = pick(await tabEls(), ALL);

// --- user drags each box 0, 120 px down-right by its border -----------------
async function drag(fromX, fromY, dx, dy) {
  const [sx, sy] = await toScreen(fromX, fromY);
  await page.mouse.move(sx, sy); await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(sx + dx * i / 8, sy + dy * i / 8); await sleep(15); }
  await page.mouse.up(); await sleep(150);
  await page.keyboard.press('Escape');
}
for (const id of ['A', 'B', 'B0', 'C']) {
  const x = 340 + COLS[id] * 250;
  await drag(x + 2, 160 + 50, 0, 120); // grab the left border low, away from the text
}
// drag T1 down to make the arrow reroute
await drag(340 + 2, 400 + 50, 0, 80);
await drag(340 + 2, 640 + 50, 0, 80);
await sleep(300);
await page.screenshot({ path: join(SHOTS, '2-after-drag.png') });
result.tab.afterDrag = pick(await tabEls(), ALL);

// --- user resizes A, B, C by the bottom-right handle (+120 wide, +40 tall) --
async function resize(id) {
  const e = (await tabEls()).find(e => e.id === id);
  const [cx, cy] = await toScreen(e.x + 2, e.y + e.h - 4);
  await page.mouse.click(cx, cy); await sleep(150);
  const [hx, hy] = await toScreen(e.x + e.w + 4, e.y + e.h + 4); // selection handle sits just outside
  await page.mouse.move(hx, hy); await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(hx + 120 * i / 8, hy + 40 * i / 8); await sleep(15); }
  await page.mouse.up(); await sleep(150); await page.keyboard.press('Escape');
}
for (const id of ['A', 'B', 'C']) await resize(id);
await sleep(300);
await page.screenshot({ path: join(SHOTS, '3-after-resize.png') });
result.tab.afterResize = pick(await tabEls(), ALL);

// --- wait for the overwrite sync, then reload ------------------------------
await sleep(2500);
const stored = (await api('GET', '/api/elements')).elements;
result.stored.afterSync = pick(stored.map(e => ({ id: e.id, type: e.type, x: Math.round(e.x), y: Math.round(e.y), w: Math.round(e.width), h: Math.round(e.height), text: e.text, fontSize: e.fontSize, containerId: e.containerId, groupIds: e.groupIds })), ALL);
await page.reload(); await page.waitForSelector('.excalidraw'); await sleep(2500); await page.evaluate(PROBE);
await page.screenshot({ path: join(SHOTS, '4-after-reload.png') });
result.tab.afterReload = pick(await tabEls(), ALL);
result.describe = await mcp.call('describe_scene', {});
const img = await mcp.call('export_to_image', { format: 'png', filePath: join(SHOTS, `5-export-${Date.now()}.png`) }).catch(e => String(e));
result.export = img;
fs.writeFileSync(join(OUT, 'result.json'), JSON.stringify(result, null, 2));
console.log('done in', Date.now() - t0, 'ms; result.json written');
await browser.close();
await mcp.call('session_end', {}).catch(() => {});
mcp.child.kill();
fs.rmSync(sandbox, { recursive: true, force: true });
process.exit(0);
