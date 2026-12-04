// THROWAWAY: run the arrow checks on real snapshots (read only).
//   session31 (2731 elements, no bound arrow labels) for b and b2,
//   the snapshots with bound arrow labels (versions collapsed to the newest) for a.
// node real-arrows.mjs            -> hits, per-frame tally, leave-one-out, timing
// node real-arrows.mjs shots      -> also one screenshot per hit (all rules) from a real tab
import fs from 'node:fs';
import { buildModel, checkA, checkB, checkB2, ALL_RULES, NAIVE_RULES } from './arrowcheck.mjs';

const DIR = '/Users/leejuo/.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/';
const S31 = 'session31-q12-steps-v1.excalidraw';
const OUT = process.env.OUT || new URL('./out', import.meta.url).pathname;
fs.mkdirSync(OUT + '/real', { recursive: true });
const load = f => JSON.parse(fs.readFileSync(DIR + f, 'utf8')).elements.filter(e => !e.isDeleted);

// snapshots with bound arrow labels, newest version per stem
const labelled = fs.readdirSync(DIR).filter(f => f.endsWith('.excalidraw') && f !== S31).filter(f => {
  const els = load(f), byId = new Map(els.map(e => [e.id, e]));
  return els.some(e => e.type === 'arrow' && (e.label || e.text)) || els.some(e => e.type === 'text' && e.containerId && byId.get(e.containerId)?.type === 'arrow');
});
const stem = f => f.replace(/\.excalidraw$/, '').replace(/-v\d+$/, '');
const ver = f => +(f.match(/-v(\d+)\.excalidraw$/)?.[1] ?? 1);
const newest = new Map();
for (const f of labelled) { const s = stem(f); if (!newest.has(s) || ver(f) > ver(newest.get(s))) newest.set(s, f); }
const scenes = [S31, ...[...newest.values()].sort()];

function run(els, rules) {
  const m = buildModel(els, rules);
  const b = checkB(m, rules);
  const hitB = new Set(b.hits.map(h => h.arrow + '|' + h.other));
  const b2 = checkB2(m, rules).hits.filter(h => !(h.other.endsWith('#label') && hitB.has(h.arrow + '|' + h.other.replace('#label', ''))));
  return { a: checkA(m, rules).hits, b: b.hits, b2, m };
}
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const report = { scenes: [], totals: {}, loo: {} };
const allHits = [];
for (const f of scenes) {
  const els = load(f);
  const byId = new Map(els.map(e => [e.id, e]));
  const frames = new Set(els.filter(e => e.type === 'frame').map(e => e.id));
  const r = run(els, ALL_RULES), n = run(els, NAIVE_RULES);
  const labelCount = r.m.arrows.filter(a => a.label).length;
  const row = { scene: f, elements: els.length, arrows: r.m.arrows.length, labelledArrows: labelCount, frames: Math.max(1, frames.size) };
  for (const k of ['a', 'b', 'b2']) { row[k] = r[k].length; row['naive_' + k] = n[k].length; }
  report.scenes.push(row);
  for (const k of ['a', 'b', 'b2']) for (const h of r[k]) allHits.push({ scene: f, ...h, frame: byId.get(h.arrow)?.frameId ?? '-' });
  for (const rule of Object.keys(ALL_RULES)) {
    const l = run(els, { ...ALL_RULES, [rule]: NAIVE_RULES[rule] });
    report.loo[rule] ||= { a: 0, b: 0, b2: 0 };
    for (const k of ['a', 'b', 'b2']) report.loo[rule][k] += l[k].length;
  }
}
for (const k of ['a', 'b', 'b2', 'naive_a', 'naive_b', 'naive_b2', 'frames', 'labelledArrows', 'arrows']) report.totals[k] = report.scenes.reduce((s, r) => s + r[k], 0);
report.totals.framesS31 = report.scenes[0].frames;
report.totals.framesLabelled = report.totals.frames - report.scenes[0].frames;

// timing: model build + each check, 21 runs, on session31 and on all labelled scenes laid side by side
const timeIt = (els, label) => {
  const t = { build: [], a: [], b: [], b2: [], total: [] }; let counts;
  for (let i = 0; i < 21; i++) {
    const t0 = performance.now(); const m = buildModel(els, ALL_RULES); const t1 = performance.now();
    const a = checkA(m, ALL_RULES); const t2 = performance.now();
    const b = checkB(m, ALL_RULES); const t3 = performance.now();
    const b2 = checkB2(m, ALL_RULES); const t4 = performance.now();
    t.build.push(t1 - t0); t.a.push(t2 - t1); t.b.push(t3 - t2); t.b2.push(t4 - t3); t.total.push(t4 - t0);
    counts = { a: a.hits.length, b: b.hits.length, b2: b2.hits.length, arrows: m.arrows.length, labels: m.arrows.filter(x => x.label).length };
  }
  const out = { label, elements: els.length, counts };
  for (const [k, v] of Object.entries(t)) out[k] = { median: +median(v).toFixed(2), min: +Math.min(...v).toFixed(2), max: +Math.max(...v).toFixed(2) };
  return out;
};
let offset = 0; const combined = [];
for (const f of scenes.slice(1)) {
  const els = load(f); const xs = els.map(e => e.x ?? 0);
  const dx = offset - Math.min(...xs);
  for (const e of els) combined.push({ ...e, id: f + ':' + e.id, x: (e.x ?? 0) + dx,
    containerId: e.containerId ? f + ':' + e.containerId : e.containerId, frameId: e.frameId ? f + ':' + e.frameId : e.frameId,
    groupIds: (e.groupIds || []).map(g => f + ':' + g),
    start: e.start?.id ? { id: f + ':' + e.start.id } : e.start, end: e.end?.id ? { id: f + ':' + e.end.id } : e.end,
    startBinding: e.startBinding ? { ...e.startBinding, elementId: f + ':' + e.startBinding.elementId } : e.startBinding,
    endBinding: e.endBinding ? { ...e.endBinding, elementId: f + ':' + e.endBinding.elementId } : e.endBinding });
  offset = Math.max(...combined.map(e => e.x + (e.width ?? 0))) + 500;
}
report.timing = [timeIt(load(S31), 'session31'), timeIt(combined, 'labelled scenes side by side')];

fs.writeFileSync(OUT + '/real-result.json', JSON.stringify({ report, hits: allHits }, null, 1));
console.table(report.scenes.map(r => ({ scene: r.scene.replace('.excalidraw', '').slice(0, 34), el: r.elements, arr: r.arrows, lab: r.labelledArrows, fr: r.frames, a: r.a, b: r.b, b2: r.b2, na: r.naive_a, nb: r.naive_b, nb2: r.naive_b2 })));
console.log('totals', JSON.stringify(report.totals));
console.log('leave-one-out totals (rule switched to naive):', JSON.stringify(report.loo));
console.log('timing', JSON.stringify(report.timing, null, 1));
const tally = {}; for (const h of allHits) { const k = `${h.scene.replace('.excalidraw', '')} ${h.frame} ${h.kind}`; tally[k] = (tally[k] || 0) + 1; }
console.log('hits per frame:', JSON.stringify(tally, null, 1));

if (process.argv[2] === 'shots') {
  const { startServer, chromium, FIBER_PROBE, sleep } = await import('../harness.mjs');
  for (const f of scenes) {
    const hits = allHits.filter(h => h.scene === f);
    if (!hits.length) continue;
    const els = load(f);
    const srv = await startServer(); let browser;
    try {
      await srv.api('POST', '/api/elements/sync', { elements: els });
      const stored = (await srv.api('GET', '/api/elements')).json.elements;
      browser = await chromium.launch();
      const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
      await page.goto(srv.base);
      await page.waitForFunction(FIBER_PROBE, null, { timeout: 30000, polling: 200 });
      await page.waitForFunction(n => window.__exApp.scene.getNonDeletedElements().filter(e => !e.containerId).length >= n, stored.filter(e => !e.containerId).length, { timeout: 60000 });
      await sleep(1500);
      const rect = await page.evaluate(() => { const r = document.querySelector('.excalidraw').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
      for (const [i, h] of hits.entries()) {
        const [cx, cy] = h.at; const rw = 520, rh = 300, rx = cx - rw / 2, ry = cy - rh / 2;
        const zoom = Math.min(2, rect.w * 0.9 / rw, rect.h * 0.9 / rh);
        const sx = -rx + (rect.w / zoom - rw) / 2, sy = -ry + (rect.h / zoom - rh) / 2;
        await page.evaluate(([sx, sy, z]) => window.__exApp.setState({ scrollX: sx, scrollY: sy, zoom: { value: z } }), [sx, sy, zoom]);
        await sleep(200);
        h.shot = `${OUT}/real/${f.replace('.excalidraw', '')}-${h.kind}-${i}.png`;
        await page.screenshot({ path: h.shot, clip: { x: rect.x + (rx + sx) * zoom, y: rect.y + (ry + sy) * zoom, width: rw * zoom, height: rh * zoom } });
      }
    } finally { await browser?.close(); srv.stop(); }
  }
  fs.writeFileSync(OUT + '/real-result.json', JSON.stringify({ report, hits: allHits }, null, 1));
}
