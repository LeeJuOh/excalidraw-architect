// THROWAWAY: timing on the real 2731-element scene (read-only source; loaded
// into a sandbox canvas through /api/elements/sync).
import fs from 'node:fs';
import { startServer, chromium, FIBER_PROBE, sleep } from './harness.mjs';
import { fromServer, Core } from './variantA.mjs';

const SRC = '/Users/leejuo/.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw';
const here = new URL('.', import.meta.url).pathname;
const coreSrc = fs.readFileSync(here + 'core.js', 'utf8');
const scene = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const timeN = (n, fn) => { const t = []; let r; for (let i = 0; i < n; i++) { const t0 = performance.now(); r = fn(); t.push(performance.now() - t0); } return { ms: median(t), r }; };
const key = f => f.kind + ':' + [...f.ids].sort().join(',');
const out = {};

const srv = await startServer();
let browser;
try {
  const s = await srv.api('POST', '/api/elements/sync', { elements: scene.elements });
  if (s.status !== 200) throw new Error('sync failed');

  // ---- A (Node) ----
  const g = []; let stored;
  for (let i = 0; i < 5; i++) { const t0 = performance.now(); stored = (await srv.api('GET', '/api/elements')).json.elements; g.push(performance.now() - t0); }
  out.getElementsMs = median(g);
  const counts = {}; for (const e of stored) if (e.frameId) counts[e.frameId] = (counts[e.frameId] || 0) + 1;
  const bigFrame = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  const frameEls = stored.filter(e => e.id === bigFrame || e.frameId === bigFrame);
  out.frame = { id: bigFrame, members: frameEls.length - 1 };
  for (const est of ['current', 'table']) {
    const whole = timeN(20, () => Core.detect(fromServer(stored, est)));
    const one = timeN(50, () => Core.detect(fromServer(frameEls, est)));
    out['A_' + est] = { wholeMs: whole.ms, frameMs: one.ms, wholeFindings: whole.r.length, frameFindings: one.r.length, byKind: tally(whole.r) };
    out['A_' + est + '_keys'] = whole.r.map(key);
  }

  // ---- B (tab) ----
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const tOpen = Date.now();
  await page.goto(srv.base);
  await page.waitForFunction(() => document.querySelector('.excalidraw'), null, { timeout: 30000 });
  await page.waitForFunction(FIBER_PROBE, null, { timeout: 30000 });
  await page.waitForFunction(n => window.__exApp.scene.getNonDeletedElements().filter(e => !e.containerId).length >= n, stored.length, { timeout: 60000, polling: 20 });
  out.B_firstLoadMs = Date.now() - tOpen;
  await sleep(1000);
  await page.addScriptTag({ content: coreSrc });
  const declared = Object.fromEntries(stored.filter(e => Core.SHAPES.has(e.type)).map(e => [e.id, [e.width, e.height]]));
  const b = await page.evaluate(([declared, frameId]) => {
    const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    const run = (n, fn) => { const t = []; let r; for (let i = 0; i < n; i++) { const t0 = performance.now(); r = fn(); t.push(performance.now() - t0); } return [med(t), r]; };
    const all = () => window.__exApp.scene.getNonDeletedElements();
    const [wholeMs, whole] = run(10, () => ProtoCore.detect(ProtoCore.fromTab(all(), declared)));
    const frameOnly = () => { const els = all(); const ids = new Set(els.filter(e => e.id === frameId || e.frameId === frameId).map(e => e.id)); return els.filter(e => ids.has(e.id) || ids.has(e.containerId)); };
    const [frameMs, one] = run(30, () => ProtoCore.detect(ProtoCore.fromTab(frameOnly(), declared)));
    // geometry the tab would send back if the server does the checks
    const geo = all().map(e => [e.id, Math.round(e.x), Math.round(e.y), Math.round(e.width), Math.round(e.height), e.containerId || 0]);
    return { wholeMs, frameMs, whole, oneLen: one.length, findingsBytes: JSON.stringify(whole).length, geoBytes: JSON.stringify(geo).length,
      fonts: [document.fonts.check('16px Nunito', 'Order'), document.fonts.check('14px "Comic Shanns"', 'GET')] };
  }, [declared, bigFrame]);
  out.B = { wholeMs: b.wholeMs, frameMs: b.frameMs, wholeFindings: b.whole.length, frameFindings: b.oneLen, byKind: tally(b.whole), findingsBytes: b.findingsBytes, geoBytes: b.geoBytes, fonts: b.fonts };

  // agreement with B (B = the tab's own layout)
  const bk = new Set(b.whole.map(key));
  for (const est of ['current', 'table']) {
    const ak = new Set(out['A_' + est + '_keys']);
    const both = [...ak].filter(k => bk.has(k)).length;
    out['agree_' + est] = { both, onlyA: ak.size - both, onlyB: bk.size - both,
      onlyAKinds: tally([...ak].filter(k => !bk.has(k)).map(k => ({ kind: k.split(':')[0] }))),
      onlyBKinds: tally([...bk].filter(k => !ak.has(k)).map(k => ({ kind: k.split(':')[0] }))) };
    delete out['A_' + est + '_keys'];
  }
  fs.writeFileSync(here + 'big-onlyB-sample.json', JSON.stringify(b.whole.filter(f => !new Set(Core.detect(fromServer(stored, 'table')).map(key)).has(key(f))).slice(0, 30), null, 1));

  // ---- B end to end for one new frame drawn into the loaded scene ----
  const idMap = new Map(frameEls.map(e => [e.id, 'n_' + e.id]));
  const strip = ({ createdAt, updatedAt, version, syncedAt, source, syncTimestamp, ...r }) => r;
  const clone = frameEls.map(e => {
    const c = strip({ ...e, id: idMap.get(e.id), x: e.x + 30000 });
    if (c.frameId) c.frameId = idMap.get(c.frameId);
    if (c.start?.id) c.start = { id: idMap.get(c.start.id) ?? c.start.id };
    if (c.end?.id) c.end = { id: idMap.get(c.end.id) ?? c.end.id };
    delete c.startBinding; delete c.endBinding; delete c.boundElements;
    return c;
  });
  const newIds = clone.map(c => c.id);
  const frameNew = idMap.get(bigFrame);
  const waiter = page.evaluate(([ids, frameId, declared]) => new Promise(resolve => {
    const want = new Set(ids);
    const tick = async () => {
      const els = window.__exApp.scene.getNonDeletedElements();
      let n = 0; for (const e of els) if (want.has(e.id)) n++;
      if (n < want.size) { setTimeout(tick, 2); return; }
      const tApplied = Date.now();
      const sub = els.filter(e => e.id === frameId || e.frameId === frameId || (e.containerId && want.has(e.containerId)));
      const f = ProtoCore.detect(ProtoCore.fromTab(sub, declared));
      const tDetected = Date.now();
      await fetch('/api/export/image/result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: 'proto-none', format: 'json', data: JSON.stringify(f) }) });
      resolve({ tApplied, tDetected, tPosted: Date.now(), findings: f.length });
    };
    tick();
  }), [newIds, frameNew, Object.fromEntries(clone.filter(e => Core.SHAPES.has(e.type)).map(e => [e.id, [e.width, e.height]]))]);
  const t0 = Date.now();
  const created = await srv.api('POST', '/api/elements/batch', { elements: clone });
  const tResp = Date.now();
  if (created.status !== 200) throw new Error('clone batch failed ' + JSON.stringify(created.json).slice(0, 300));
  const w = await waiter;
  out.B_e2e_frame = { batchHttpMs: tResp - t0, appliedMs: w.tApplied - t0, detectMs: w.tDetected - w.tApplied, postMs: w.tPosted - w.tDetected, totalMs: w.tPosted - t0, findings: w.findings, elements: clone.length };
  const storedAfter = (await srv.api('GET', '/api/elements')).json.elements;
  const newEls = storedAfter.filter(e => idMap.has(e.id.replace(/^n_/, '')) && e.id.startsWith('n_'));
  out.A_e2e_frame = { detectMs: timeN(20, () => Core.detect(fromServer(newEls, 'table'))).ms };

  // ---- existing export round trip shape, with one tab ----
  await srv.api('DELETE', '/api/elements/clear');
  await srv.api('POST', '/api/elements/batch', { elements: [{ id: 'x1', type: 'rectangle', x: 0, y: 0, width: 200, height: 60 }] });
  await sleep(1500);
  let t = Date.now(); const ex = await srv.api('POST', '/api/export/image', { format: 'svg' });
  out.exportRoundTripOneTabMs = { ms: Date.now() - t, status: ex.status };

  // ---- no tab ----
  await page.close();
  await sleep(500);
  t = Date.now(); const nt = await srv.api('POST', '/api/export/image', { format: 'svg' });
  out.exportNoTab = { ms: Date.now() - t, status: nt.status, error: nt.json.error };
} finally {
  await browser?.close();
  srv.stop();
}
console.log(JSON.stringify(out, null, 1));
fs.writeFileSync(here + 'big-result.json', JSON.stringify(out, null, 1));

function tally(fs_) { const t = {}; for (const f of fs_) t[f.kind] = (t[f.kind] || 0) + 1; return t; }
