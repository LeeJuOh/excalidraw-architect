// THROWAWAY: on the real scene, compare tab-measured text size with both
// estimators (free texts and labels), and check the stored box height after
// the tab grew it.
import fs from 'node:fs';
import { startServer, chromium, FIBER_PROBE, sleep } from './harness.mjs';
import { ESTIMATORS, textBox, wrap, containerMax, grownHeight } from './textlayout.mjs';
const SRC = '/Users/leejuo/.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw';
const here = new URL('.', import.meta.url).pathname;
const scene = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const srv = await startServer();
let browser; const out = {};
try {
  await srv.api('POST', '/api/elements/sync', { elements: scene.elements });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(srv.base);
  await page.waitForFunction(FIBER_PROBE, null, { timeout: 30000, polling: 200 });
  await page.waitForFunction(n => window.__exApp.scene.getNonDeletedElements().filter(e => !e.containerId).length >= n, scene.elements.length, { timeout: 60000 });
  await sleep(1500);
  const tab = await page.evaluate(() => window.__exApp.scene.getNonDeletedElements().map(e => ({ id: e.id, type: e.type, w: e.width, h: e.height, containerId: e.containerId, lines: e.type === 'text' ? e.text.split('\n').length : 0 })));
  const byId = new Map(tab.map(e => [e.id, e]));
  const labelOf = new Map(tab.filter(e => e.containerId).map(e => [e.containerId, e]));
  for (const est of ['current', 'table']) {
    const dw = [], dh = [];
    for (const e of scene.elements.filter(e => e.type === 'text')) {
      const t = byId.get(e.id); if (!t) continue;
      const b = textBox(e.text, e.fontSize ?? 16, e.fontFamily ?? 6, ESTIMATORS[est]);
      dw.push(Math.abs(b.w - t.w)); dh.push(Math.abs(b.h - t.h));
    }
    let lineMiss = 0, heightErr = [];
    for (const e of scene.elements.filter(e => e.label)) {
      const t = labelOf.get(e.id); const c = byId.get(e.id); if (!t || !c) continue;
      const fs_ = e.label.fontSize ?? 16, fam = e.label.fontFamily ?? 6;
      const { mw, mh } = containerMax(e.type, e.width, e.height);
      const r = wrap(e.label.text, fs_, fam, mw, ESTIMATORS[est]);
      const th = r.lines.length * fs_ * ESTIMATORS[est].lineHeight(fam);
      const h = th > mh ? grownHeight(e.type, th) : e.height;
      if (r.lines.length !== t.lines) lineMiss++;
      heightErr.push(Math.abs(h - c.h));
    }
    out[est] = { freeTexts: dw.length, widthErrPx: { median: +q(dw, 0.5).toFixed(1), p95: +q(dw, 0.95).toFixed(1), max: +Math.max(...dw).toFixed(1), over6px: dw.filter(d => d > 6).length }, heightErrPx: { median: +q(dh, 0.5).toFixed(1), max: +Math.max(...dh).toFixed(1) },
      labels: heightErr.length, labelLineCountMiss: lineMiss, labelBoxHeightErrMax: +Math.max(...heightErr).toFixed(1) };
  }
  out.labelsThatGrewInTab = scene.elements.filter(e => e.label && byId.get(e.id) && byId.get(e.id).h > e.height + 0.5).length;
  // stored height after the tab grew a box (fresh tiny scene)
  await srv.api('DELETE', '/api/elements/clear');
  await srv.api('POST', '/api/elements/batch', { elements: [{ id: 'g1', type: 'rectangle', x: 0, y: 0, width: 200, height: 60, label: { text: 'Payment gateway adapter for card and bank transfers', fontFamily: 6, fontSize: 16 } }] });
  await sleep(1500);
  const tabH = await page.evaluate(() => window.__exApp.scene.getNonDeletedElements().find(e => e.id === 'g1').height);
  const storedH = (await srv.api('GET', '/api/elements/g1')).json.element.height;
  out.grownBox = { tabHeight: tabH, storedHeight: storedH };
} finally {
  await browser?.close();
  srv.stop();
}
console.log(JSON.stringify(out, null, 1));
fs.writeFileSync(here + 'width-error.json', JSON.stringify(out, null, 1));
