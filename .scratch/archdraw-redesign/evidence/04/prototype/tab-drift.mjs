// Throwaway prototype: which fields does a real browser tab change on its own
// when it receives agent-written elements and syncs them back?
//   node tab-drift.mjs <repo with built dist/> <out dir>   (writes <out dir>/snaps.json)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path, { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const repoRoot = process.argv[2];
const dist = join(repoRoot, 'dist');
const { chromium } = await import(pathToFileURL(join(repoRoot, 'node_modules/playwright/index.mjs')).href);
const { prepareElement, prepareElementUpdate } = await import(pathToFileURL(join(dist, 'core', 'normalize.js')).href);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-proto-')));
const port = 41000 + Math.floor(Math.random() * 2000);
const base = `http://127.0.0.1:${port}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const child = spawn(process.execPath, [join(dist, 'server.js')], {
  cwd: repoRoot,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox },
  stdio: ['ignore', 'ignore', 'inherit']
});
for (let i = 0; i < 80; i++) { try { if ((await fetch(`${base}/health`)).ok) break; } catch {} await sleep(100); }

async function api(method, route, body) {
  const r = await fetch(`${base}${route}`, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
}
const all = async () => (await api('GET', '/api/elements')).json.elements;
const update = async (id, updates) => {
  const existing = (await api('GET', `/api/elements/${id}`)).json.element;
  const { id: _id, ...body } = prepareElementUpdate(id, updates, existing.type);
  return api('PUT', `/api/elements/${id}`, body);
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto(base);
await page.getByRole('button', { name: 'Sync to Backend', exact: true }).waitFor();
await page.waitForFunction(() => !document.querySelector('.scene-load-status'));

let syncs = 0;
page.on('response', r => { if (r.url().endsWith('/api/elements/sync')) syncs++; });

async function userWiggleAndWaitSync() {
  const before = syncs;
  // Pointer down on empty canvas sets userInteracted; moves fire onChange.
  await page.mouse.move(1300, 850);
  await page.mouse.down(); await page.mouse.up();
  for (let i = 0; i < 5; i++) { await page.mouse.move(1300 - i * 3, 850 - i * 2); await sleep(30); }
  const deadline = Date.now() + 6000;
  while (syncs === before && Date.now() < deadline) await sleep(100);
  await sleep(300);
  return syncs > before;
}

const IGNORED = new Set(['syncedAt', 'source', 'syncTimestamp', 'createdAt', 'updatedAt', 'version', 'versionNonce', 'seed', 'updated', 'index']);
function diff(before, after, title) {
  const b = new Map(before.map(e => [e.id, e]));
  const a = new Map(after.map(e => [e.id, e]));
  console.log(`\n== ${title}`);
  for (const [id, el] of a) {
    const old = b.get(id);
    if (!old) { console.log(`  + ${id} ${el.type}${el.containerId ? ` (label of ${el.containerId})` : ''} text=${JSON.stringify(el.originalText ?? el.text)}`); continue; }
    const keys = new Set([...Object.keys(old), ...Object.keys(el)]);
    const changed = [];
    for (const k of keys) {
      if (IGNORED.has(k)) continue;
      if (JSON.stringify(old[k]) !== JSON.stringify(el[k])) changed.push(`${k}: ${JSON.stringify(old[k])?.slice(0, 80)} -> ${JSON.stringify(el[k])?.slice(0, 80)}`);
    }
    if (changed.length) console.log(`  ~ ${id} ${el.type}\n      ${changed.join('\n      ')}`);
  }
  for (const id of b.keys()) if (!a.has(id)) console.log(`  - ${id}`);
}

const els = [
  { id: 'F', type: 'frame', name: 'F', x: 0, y: 0, width: 1000, height: 600 },
  { id: 'A', type: 'rectangle', x: 40, y: 40, width: 200, height: 60, text: '주문 서비스가 결제 요청을 받아 검증하고 큐에 넣는다', frameId: 'F', backgroundColor: '#a5d8ff', fillStyle: 'solid' },
  { id: 'B', type: 'rectangle', x: 360, y: 40, width: 200, height: 60, text: 'billing', frameId: 'F', backgroundColor: '#b2f2bb', fillStyle: 'solid' },
  { id: 'E', type: 'ellipse', x: 40, y: 220, width: 200, height: 60, text: 'users', frameId: 'F' },
  { id: 'D', type: 'diamond', x: 360, y: 220, width: 200, height: 80, text: 'ok?', frameId: 'F' },
  { id: 'T1', type: 'text', x: 40, y: 400, text: 'left text', frameId: 'F' },
  { id: 'T2', type: 'text', x: 400, y: 400, text: 'centered title', textAlign: 'center', frameId: 'F' },
  { id: 'AB', type: 'arrow', x: 240, y: 70, startElementId: 'A', endElementId: 'B', frameId: 'F', text: 'pays' },
  { id: 'EL', type: 'arrow', x: 640, y: 60, points: [[0, 0], [120, 80]], elbowed: true, frameId: 'F' },
  { id: 'ELB', type: 'arrow', x: 240, y: 250, startElementId: 'E', endElementId: 'D', elbowed: true, frameId: 'F' },
  { id: 'L', type: 'line', x: 640, y: 300, points: [[0, 0], [100, 0]], frameId: 'F' },
];
const created = await api('POST', '/api/elements/batch', { elements: els.map(prepareElement) });
if (created.status !== 200) throw new Error(JSON.stringify(created.json));
await sleep(500);
const s0 = await all();
console.log('sync1 happened:', await userWiggleAndWaitSync());
const s1 = await all();
diff(s0, s1, 'agent batch create -> first tab sync (server form -> tab form)');

await update('B', { text: 'billing v2' });
await sleep(300);
const s2 = await all();
console.log('sync2 happened:', await userWiggleAndWaitSync());
const s3 = await all();
diff(s2, s3, 'agent label update on B -> tab sync');

await update('A', { x: 80 });
await sleep(300);
const s4 = await all();
console.log('sync3 happened:', await userWiggleAndWaitSync());
const s5 = await all();
diff(s4, s5, 'agent move A -> tab sync');

console.log('sync4 happened (no agent write):', await userWiggleAndWaitSync());
const s6 = await all();
diff(s5, s6, 'no write, just another tab sync');

fs.writeFileSync(join(process.argv[3], 'snaps.json'), JSON.stringify({s0,s1,s2,s3,s4,s5,s6}));
await browser.close();
child.kill();
