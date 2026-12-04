// THROWAWAY: fixture run. A (two estimators) vs B (real tab), plus per-case
// screenshots of the real tab for ground truth.
import fs from 'node:fs';
import { startServer, chromium, prepareElement, FIBER_PROBE, sleep } from './harness.mjs';
import { fixtureElements, fixtureCases, post } from './fixture.mjs';
import { fromServer, Core } from './variantA.mjs';

const here = new URL('.', import.meta.url).pathname;
const coreSrc = fs.readFileSync(here + 'core.js', 'utf8');
const srv = await startServer();
let browser;
try {
  const created = await srv.api('POST', '/api/elements/batch', { elements: fixtureElements().map(prepareElement) });
  if (created.status !== 200) throw new Error(JSON.stringify(created.json).slice(0, 500));
  // stand-in for a user drag: the server would grow the frame on an agent write
  const stored0 = (await srv.api('GET', '/api/elements')).json.elements;
  const edited = stored0.map(e => (post[e.id] ? { ...e, ...post[e.id] } : e));
  const synced = await srv.api('POST', '/api/elements/sync', { elements: edited });
  if (synced.status !== 200) throw new Error('sync failed');
  const stored = (await srv.api('GET', '/api/elements')).json.elements;
  const declared = Object.fromEntries(stored.filter(e => Core.SHAPES.has(e.type)).map(e => [e.id, [e.width, e.height]]));

  // ---- variant A ----
  const A = {};
  for (const est of ['current', 'table']) {
    const t0 = performance.now();
    const f = Core.detect(fromServer(stored, est));
    A[est] = { findings: f, ms: performance.now() - t0 };
  }

  // ---- variant B (real tab) ----
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 2 });
  await page.goto(srv.base);
  await page.waitForFunction(() => document.querySelector('.excalidraw'), null, { timeout: 15000 });
  await page.waitForFunction(FIBER_PROBE, null, { timeout: 15000 });
  await page.waitForFunction(n => window.__exApp.scene.getNonDeletedElements().length >= n, stored.length, { timeout: 20000 });
  await sleep(1500);
  await page.addScriptTag({ content: coreSrc });
  const B = await page.evaluate((declared) => {
    const t0 = performance.now();
    const els = window.__exApp.scene.getNonDeletedElements();
    const items = ProtoCore.fromTab(els, declared);
    const findings = ProtoCore.detect(items);
    return { findings, ms: performance.now() - t0, fonts: [document.fonts.check('16px Nunito', 'Order'), document.fonts.check('14px "Comic Shanns"', 'GET')],
      labels: els.filter(e => e.type === 'text' && e.containerId).map(e => ({ c: e.containerId, lines: e.text.split('\n').length, text: e.text })) };
  }, declared);

  // ---- score ----
  const caseOf = new Map();
  for (const c of fixtureCases) for (const e of c.els) caseOf.set(e.id, c.id);
  const predicted = (findings) => {
    const p = {}; const stray = [];
    for (const f of findings) {
      const cs = [...new Set(f.ids.map(id => caseOf.get(id.replace('#label', ''))).filter(Boolean))];
      if (cs.length === 0) { stray.push(f); continue; }
      for (const c of cs) (p[c] ||= new Set()).add(f.kind);
    }
    return { p, stray };
  };
  const report = { A_current: predicted(A.current.findings), A_table: predicted(A.table.findings), B: predicted(B.findings) };
  const rows = [];
  for (const c of fixtureCases) {
    const row = { case: c.id, expect: c.expect.join('+') || '-' };
    for (const [k, r] of Object.entries(report)) row[k] = [...(r.p[c.id] || [])].sort().join('+') || '-';
    rows.push(row);
  }
  console.table(rows);
  for (const [k, r] of Object.entries(report)) if (r.stray.length) console.log(k, 'stray', JSON.stringify(r.stray));
  console.log('A ms', A.current.ms.toFixed(2), A.table.ms.toFixed(2), 'B in-tab ms', B.ms.toFixed(2), 'fonts', B.fonts);
  console.log('tab label lines', JSON.stringify(B.labels.map(l => [l.c, l.lines])));
  fs.writeFileSync(here + 'fixture-result.json', JSON.stringify({ rows, A_current: A.current.findings, A_table: A.table.findings, B: B.findings, labels: B.labels }, null, 1));

  // ---- screenshots: one crop per case, from the real tab ----
  const tabEls = await page.evaluate(() => window.__exApp.scene.getNonDeletedElements().map(e => ({ id: e.id, containerId: e.containerId, x: e.x, y: e.y, w: e.width, h: e.height, type: e.type, points: e.points })));
  const rect = await page.evaluate(() => { const r = document.querySelector('.excalidraw').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const shot = async (name, reg) => {
    const pad = 30; const rx = reg.x - pad, ry = reg.y - pad, rw = reg.w + 2 * pad, rh = reg.h + 2 * pad;
    const zoom = Math.min(2, (rect.w * 0.7) / rw, (rect.h * 0.7) / rh);
    const scrollX = -rx + (rect.w / zoom - rw) / 2, scrollY = -ry + (rect.h / zoom - rh) / 2;
    await page.evaluate(([scrollX, scrollY, zoom]) => window.__exApp.setState({ scrollX, scrollY, zoom: { value: zoom } }), [scrollX, scrollY, zoom]);
    await sleep(250);
    const clip = { x: rect.x + (rx + scrollX) * zoom, y: rect.y + (ry + scrollY) * zoom, width: rw * zoom, height: rh * zoom };
    await page.screenshot({ path: `${here}shots/${name}.png`, clip });
  };
  for (const c of fixtureCases) {
    const ids = new Set(c.els.map(e => e.id));
    const mine = tabEls.filter(e => ids.has(e.id) || ids.has(e.containerId));
    const boxes = mine.map(e => (e.points ? Core.linearBox(e) : { x: e.x, y: e.y, w: e.w, h: e.h }));
    const minX = Math.min(...boxes.map(b => b.x)), minY = Math.min(...boxes.map(b => b.y));
    const maxX = Math.max(...boxes.map(b => b.x + b.w)), maxY = Math.max(...boxes.map(b => b.y + b.h));
    await shot(c.id, { x: minX, y: minY, w: maxX - minX, h: maxY - minY });
  }
  await shot('overview', { x: -20, y: -40, w: 2560, h: 2220 });
} finally {
  await browser?.close();
  srv.stop();
}
