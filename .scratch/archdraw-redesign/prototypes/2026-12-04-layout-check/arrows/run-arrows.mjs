// THROWAWAY: score the arrow checks on the fixture. Three columns per check:
// server store with all rules, server store with naive rules, real tab geometry with all rules.
// Plus leave-one-out on the rules, the label-box error against the tab, and per-case screenshots.
import fs from 'node:fs';
import { startServer, chromium, prepareElement, FIBER_PROBE, sleep } from '../harness.mjs';
import { fixtureElements, fixtureCases } from './fixture-arrows.mjs';
import { buildModel, checkA, checkB, checkB2, ALL_RULES, NAIVE_RULES } from './arrowcheck.mjs';

const here = new URL('.', import.meta.url).pathname;
const OUT = process.env.OUT || here + 'out';
fs.mkdirSync(OUT + '/shots', { recursive: true });

const caseOf = new Map();
for (const c of fixtureCases) for (const e of c.els) caseOf.set(e.id, c.id);
const KINDS = ['a', 'b', 'b2'];

export function runChecks(elements, rules = ALL_RULES, opts = {}) {
  const m = buildModel(elements, rules, opts);
  const b = checkB(m, rules);
  const hitB = new Set(b.hits.map(h => h.arrow + '|' + h.other));
  const b2 = checkB2(m, rules).hits.map(h => ({ ...h, redundant: h.other.endsWith('#label') && hitB.has(h.arrow + '|' + h.other.replace('#label', '')) }));
  return { a: checkA(m, rules).hits, b: b.hits, b2, unchecked: b.unchecked, model: m };
}

function score(res) {
  const pred = {};
  for (const k of KINDS) for (const h of res[k]) {
    if (h.redundant) continue;
    const c = caseOf.get(h.arrow) ?? caseOf.get(h.other.replace('#label', ''));
    (pred[c] ||= new Set()).add(k);
  }
  const t = Object.fromEntries(KINDS.map(k => [k, { found: 0, missed: 0, falseAlert: 0, missedIds: [], falseIds: [] }]));
  for (const c of fixtureCases) for (const k of KINDS) {
    const e = c.expect.includes(k), p = pred[c.id]?.has(k);
    if (e && p) t[k].found++;
    else if (e) { t[k].missed++; t[k].missedIds.push(c.id); }
    else if (p) { t[k].falseAlert++; t[k].falseIds.push(c.id); }
  }
  return { t, pred };
}

const srv = await startServer();
let browser;
try {
  const created = await srv.api('POST', '/api/elements/batch', { elements: fixtureElements().map(prepareElement) });
  if (created.status !== 200) throw new Error(JSON.stringify(created.json).slice(0, 500));
  const stored = (await srv.api('GET', '/api/elements')).json.elements;
  fs.writeFileSync(OUT + '/fixture-stored.json', JSON.stringify(stored));

  const serverAll = runChecks(stored, ALL_RULES);
  const serverNaive = runChecks(stored, NAIVE_RULES);
  const loo = {};
  for (const r of Object.keys(ALL_RULES)) loo[r] = score(runChecks(stored, { ...ALL_RULES, [r]: NAIVE_RULES[r] })).t;

  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 2 });
  await page.goto(srv.base);
  await page.waitForFunction(FIBER_PROBE, null, { timeout: 15000, polling: 200 });
  await page.waitForFunction(n => window.__exApp.scene.getNonDeletedElements().filter(e => !e.containerId).length >= n, stored.length, { timeout: 20000 });
  await sleep(1500);
  const tab = await page.evaluate(() => window.__exApp.scene.getNonDeletedElements().map(e => JSON.parse(JSON.stringify(e))));
  const tabAll = runChecks(tab, ALL_RULES, { tabLabels: true });

  const S = { serverAll: score(serverAll), serverNaive: score(serverNaive), tabAll: score(tabAll) };
  const rows = fixtureCases.map(c => ({ case: c.id, expect: c.expect.join('+') || '-',
    ...Object.fromEntries(Object.entries(S).map(([k, s]) => [k, [...(s.pred[c.id] || [])].sort().join('+') || '-'])) }));
  console.table(rows);
  for (const [k, s] of Object.entries(S)) console.log(k, JSON.stringify(Object.fromEntries(KINDS.map(x => [x, [s.t[x].found, s.t[x].missed, s.t[x].falseAlert, s.t[x].missedIds.join(','), s.t[x].falseIds.join(',')]]))));
  console.log('unchecked (server all):', serverAll.unchecked.join(','));
  console.log('leave-one-out (rule switched to naive): [found, missed, false] per check');
  for (const [r, t] of Object.entries(loo)) console.log(' ', r.padEnd(11), KINDS.map(k => `${k} ${t[k].found}/${t[k].missed}/${t[k].falseAlert}${t[k].falseIds.length ? ' ' + t[k].falseIds.join(',') : ''}${t[k].missedIds.length ? ' miss ' + t[k].missedIds.join(',') : ''}`).join(' | '));

  // label box: estimate from the store vs what the tab laid out
  const tabById = new Map(tab.map(e => [e.id, e]));
  const errs = [];
  for (const a of serverAll.model.arrows) {
    if (!a.label) continue;
    const t = tab.find(e => e.type === 'text' && e.containerId === a.id);
    if (!t) { errs.push({ id: a.id, missingInTab: true }); continue; }
    const d = [a.label.x - t.x, a.label.y - t.y, a.label.w - t.width, a.label.h - t.height].map(v => +v.toFixed(1));
    errs.push({ id: a.id, d, max: Math.max(...d.map(Math.abs)), lines: [a.label.lines, t.text.split('\n').length] });
  }
  console.log('label box error vs tab (x, y, w, h):', JSON.stringify(errs));

  // per-case screenshots from the tab
  const rect = await page.evaluate(() => { const r = document.querySelector('.excalidraw').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const bboxOf = (e) => {
    if (e.points) { const xs = e.points.map(p => e.x + p[0]), ys = e.points.map(p => e.y + p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; }
    return { x: e.x, y: e.y, w: e.width, h: e.height };
  };
  for (const c of fixtureCases) {
    const ids = new Set(c.els.map(e => e.id));
    const mine = tab.filter(e => ids.has(e.id) || ids.has(e.containerId));
    const bs = mine.map(bboxOf);
    const pad = 24, rx = Math.min(...bs.map(b => b.x)) - pad, ry = Math.min(...bs.map(b => b.y)) - pad;
    const rw = Math.max(...bs.map(b => b.x + b.w)) + pad - rx, rh = Math.max(...bs.map(b => b.y + b.h)) + pad - ry;
    const zoom = Math.min(2, (rect.w * 0.9) / rw, (rect.h * 0.9) / rh);
    const sx = -rx + (rect.w / zoom - rw) / 2, sy = -ry + (rect.h / zoom - rh) / 2;
    await page.evaluate(([sx, sy, z]) => window.__exApp.setState({ scrollX: sx, scrollY: sy, zoom: { value: z } }), [sx, sy, zoom]);
    await sleep(250);
    await page.screenshot({ path: `${OUT}/shots/${c.id}.png`, clip: { x: rect.x + (rx + sx) * zoom, y: rect.y + (ry + sy) * zoom, width: rw * zoom, height: rh * zoom } });
  }
  fs.writeFileSync(OUT + '/fixture-result.json', JSON.stringify({ rows, scores: Object.fromEntries(Object.entries(S).map(([k, s]) => [k, s.t])), loo, labelErr: errs,
    hits: { serverAll: { a: serverAll.a, b: serverAll.b, b2: serverAll.b2 }, tabAll: { a: tabAll.a, b: tabAll.b, b2: tabAll.b2 } } }, null, 1));
} finally {
  await browser?.close();
  srv.stop();
}
