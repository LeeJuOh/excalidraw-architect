// Replays the real check's drawing (agent-calls.json: the host's create,
// update and group calls) on a given build, deletes the RISK badge in a real
// tab as real-check.mjs did, and reports, before and after, which arrow
// labels the frame's SVG export holds and where the tab puts them.
//
//   node replay.mjs <checkout with a built dist/> agent-calls.json
//   PUTS=9 node replay.mjs ...   instead: nine agent writes at once to a free text
//                                (GAP=ms: one after another, that far apart)
//   BURST=9 node replay.mjs ...  instead: a sync that takes nine legend elements
//                                out of their frame, which the server puts back
//   LOCKED=1 AGENT_WRITE=reframe ...  a locked box in the frame, put back by the agent
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
const repo = path.resolve(process.argv[2]);
const calls = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const { prepareElement, prepareElementUpdate } = await import(pathToFileURL(path.join(repo, 'dist/core/normalize.js')).href);
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'replay-'));
const port = 38000 + Math.floor(Math.random() * 1000);
const url = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, [path.join(repo, 'dist/server.js')], { cwd: repo, env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox }, stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const api = async (method, route, body) => (await fetch(url + route, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json();
let browser;
try {
  for (;;) { try { if ((await fetch(url + '/health')).ok) break; } catch {} await sleep(100); }
  const types = {};
  for (const [name, input] of calls) {
    if (name === 'batch_create_elements') { for (const el of input.elements) types[el.id] = el.type; await api('POST', '/api/elements/batch', { elements: input.elements.map(prepareElement) }); }
    if (name === 'update_element') { const { id, ...u } = input; await api('PUT', `/api/elements/${id}`, prepareElementUpdate(id, u, types[id])); }
    if (name === 'group_elements') { const g = 'grp1'; for (const id of input.elementIds) await api('PUT', `/api/elements/${id}`, { groupIds: [g] }); }
  }
  if (process.env.LOCKED) await api('POST', '/api/elements/batch', { elements: [{ id: 'lk', type: 'rectangle', x: 40, y: 459, width: 28, height: 14, frameId: 'chg', locked: true, strokeColor: '#2f9e44', backgroundColor: '#ffffff', fillStyle: 'solid', roughness: 0 }] });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1800, height: 1100 } });
  const sync = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  const all = []; page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/api/elements/sync')) all.push(r.postDataJSON()); });
  const wsLog = []; page.on('websocket', ws => ws.on('framereceived', f => { const m = JSON.parse(f.payload); wsLog.push([all.length, m.type + ':' + (m.element?.id ?? m.elementId ?? '')]); }));
  globalThis.dumpSyncs = () => { all.forEach((b, i) => { const t = b.elements.find(e => e.containerId === 'a_old'); const a = b.elements.find(e => e.id === 'a_old'); console.log('sync', i, 'a_old label', t && [Math.round(t.x), Math.round(t.y)], 'arrow', a && [Math.round(a.x), Math.round(a.y)], 'userChanged', JSON.stringify(b.userChangedIds)); }); console.log('ws', JSON.stringify(wsLog.filter(([, m]) => !m.startsWith('initial')))); };
  await page.goto(url); await sync.waitFor(); while (!(await sync.isEnabled())) await sleep(200); await sleep(1000);
  await sync.click(); await sleep(2000);
  const labels = async tag => {
    const svg = (await api('POST', '/api/export/image', { format: 'svg', background: true, frame: 'chg' })).data ?? '';
    const els = (await api('GET', '/api/elements')).elements;
    const arrowLabels = els.filter(e => e.type === 'text' && e.containerId && els.find(c => c.id === e.containerId)?.type === 'arrow');
    console.log(tag, JSON.stringify(arrowLabels.map(t => ({ c: t.containerId, frameId: t.frameId, inSvg: svg.includes((t.originalText ?? t.text).split('\n')[0].split(' ')[0] + ' ' + (t.originalText ?? t.text).split('\n')[0].split(' ')[1]) }))));
    const arrows = els.filter(e => e.type === 'arrow').map(a => ({ id: a.id, frameId: a.frameId, groupIds: a.groupIds }));
    console.log(tag, 'arrows', JSON.stringify(arrows));
  };
  await labels('before');
  const els = (await api('GET', '/api/elements')).elements;
  const badge = els.find(e => e.id === 'badge');
  const origin = await page.locator('.excalidraw').boundingBox();
  const at = (x, y) => ({ x: origin.x + x, y: origin.y + y });
  const c = at(badge.x + badge.width / 2, badge.y + badge.height / 2);
  if (process.env.PUTS) {
    // The agent moves a free text n times in a row, each a separate write.
    const n = Number(process.env.PUTS);
    if (process.env.GAP) for (let i = 0; i < n; i++) { await api('PUT', '/api/elements/info', { x: 41 + i }); await sleep(Number(process.env.GAP)); }
    else await Promise.all(Array.from({ length: n }, (_, i) => api('PUT', '/api/elements/info', { x: 41 + i })));
    await sleep(2000);
    await labels('after-puts-' + n);
    await sync.click(); await sleep(1500); globalThis.dumpSyncs(); process.exit(0);
  }
  if (process.env.BURST) {
    // Another client sends the store back with the legend out of its frame; the
    // server puts it back and tells the tab, as after the user's ungroup.
    const store = (await api('GET', '/api/elements')).elements;
    const n = Number(process.env.BURST);
    let k = 0;
    await api('POST', '/api/elements/sync', { elements: store.map(e => (e.customData?.archdraw?.legendOf && k++ < n ? { ...e, frameId: null } : e)), userChangedIds: [] });
    await sleep(2000);
    await labels('after-burst-' + n);
    await sync.click(); await sleep(1500); globalThis.dumpSyncs(); process.exit(0);
  }
  if (process.env.SERVER_DELETE) {
    const msgs = []; page.on('websocket', ws => ws.on('framereceived', f => { const m = JSON.parse(f.payload); msgs.push(m.type + ':' + (m.element?.id ?? m.elementId ?? (m.elements ?? []).map(e => e.id).join(','))); }));
    await page.reload(); await sync.waitFor(); while (!(await sync.isEnabled())) await sleep(200); await sleep(1000);
    await api('DELETE', '/api/elements/badge'); await sleep(2000);
    console.log('messages', msgs.join(' | '));
    await labels('after-server-delete'); process.exit(0);
  }
  await page.mouse.click(c.x, c.y);
  if (process.argv[4] !== 'nogroup') { await page.keyboard.press('ControlOrMeta+Shift+G'); await page.mouse.click(at(1700, 1000).x, at(1700, 1000).y); await page.mouse.click(c.x, c.y); }
  await page.keyboard.press('Delete');
  await page.mouse.click(at(1700, 1000).x, at(1700, 1000).y);
  await sleep(3000);
  if (process.env.AGENT_WRITE === 'reframe') { await api('PUT', '/api/elements/lk', { frameId: 'chg' }); await sleep(1500); } if (process.env.AGENT_WRITE === 'put') { await api('PUT', '/api/elements/billing', { backgroundColor: '#e9ecef' }); await sleep(1500); } if (process.env.AGENT_WRITE === 'text') { await api('PUT', '/api/elements/info', { x: 41 }); await sleep(1500); } if (process.env.AGENT_WRITE === 'delete') { await api('DELETE', '/api/elements/badges'); await sleep(1500); }
  await labels('after');
  const svg = (await api('POST', '/api/export/image', { format: 'svg', background: true, frame: 'chg' })).data ?? '';
  fs.writeFileSync(process.env.SVG_OUT || '/dev/null', svg);
  const synced = [];
  page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/api/elements/sync')) synced.push(r.postDataJSON()); });
  await sync.click(); await sleep(1500);
  const tab = synced.at(-1)?.elements ?? [];
  for (const id of ['a_old', 'a_new1', 'a_new2']) {
    const a = tab.find(e => e.id === id); const t = tab.filter(e => e.containerId === id);
    console.log(id, JSON.stringify({ x: a?.x, y: a?.y, frameId: a?.frameId, bound: a?.boundElements, labels: t.map(l => ({ id: l.id, x: Math.round(l.x), y: Math.round(l.y), w: Math.round(l.width), frameId: l.frameId, del: l.isDeleted, idx: l.index })) }));
  }
  console.log('frame', JSON.stringify(tab.find(e => e.id === 'chg')));
  globalThis.dumpSyncs();
  for (const [i, b] of all.entries()) console.log('sync', i, 'frameless', b.elements.filter(e => e.type !== 'frame' && !e.frameId).map(e => e.id + (e.locked ? '(L)' : '')).join(' '));
  for (const id of ['chg~legend~new~sample', 'chg~legend~new', 'chg~legend~proposed']) {
    for (const [i, b] of all.entries()) { const e = b.elements.find(x => x.id === id); console.log('sync', i, id, e && JSON.stringify({ x: e.x, y: e.y, w: e.width, h: e.height, locked: e.locked, frameId: e.frameId, sc: e.strokeColor, sw: e.strokeWidth, ss: e.strokeStyle, r: e.roughness, o: e.opacity, bg: e.backgroundColor, fs: e.fillStyle, ff: e.fontFamily, fz: e.fontSize, ta: e.textAlign, a: e.angle, cid: e.containerId })); }
  }
  console.log('order idx', tab.map(e => e.id + ':' + e.index).join(' '));
} finally { await browser?.close(); child.kill(); }
