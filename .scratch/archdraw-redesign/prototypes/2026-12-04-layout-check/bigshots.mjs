// THROWAWAY: screenshots of a few big-scene findings in the real tab.
import fs from 'node:fs';
import { startServer, chromium, FIBER_PROBE, sleep } from './harness.mjs';
const SRC = '/Users/leejuo/.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw';
const here = new URL('.', import.meta.url).pathname;
const scene = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const targets = { big_cylinder: ['k_dflow_e15', 'k_dflow_e9'], big_boundary_text: ['l_a_e52', 'l_a_boundary', 'l_a_x1'], big_concept: ['k_concept_e4', 'k_concept_e15', 'k_concept_e14'] };
const srv = await startServer();
let browser;
try {
  await srv.api('POST', '/api/elements/sync', { elements: scene.elements });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  await page.goto(srv.base);
  await page.waitForFunction(FIBER_PROBE, null, { timeout: 30000, polling: 200 });
  await page.waitForFunction(n => window.__exApp.scene.getNonDeletedElements().filter(e => !e.containerId).length >= n, scene.elements.length, { timeout: 60000 });
  await sleep(1500);
  const rect = await page.evaluate(() => { const r = document.querySelector('.excalidraw').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  for (const [name, ids] of Object.entries(targets)) {
    const els = await page.evaluate(ids => window.__exApp.scene.getNonDeletedElements().filter(e => ids.includes(e.id)).map(e => ({ x: e.x, y: e.y, w: e.width, h: e.height })), ids);
    const minX = Math.min(...els.map(b => b.x)) - 60, minY = Math.min(...els.map(b => b.y)) - 60;
    const rw = Math.max(...els.map(b => b.x + b.w)) + 60 - minX, rh = Math.max(...els.map(b => b.y + b.h)) + 60 - minY;
    const zoom = Math.min(2, rect.w * 0.7 / rw, rect.h * 0.7 / rh);
    const sx = -minX + (rect.w / zoom - rw) / 2, sy = -minY + (rect.h / zoom - rh) / 2;
    await page.evaluate(([sx, sy, z]) => window.__exApp.setState({ scrollX: sx, scrollY: sy, zoom: { value: z } }), [sx, sy, zoom]);
    await sleep(300);
    await page.screenshot({ path: `${here}shots/${name}.png`, clip: { x: rect.x + (minX + sx) * zoom, y: rect.y + (minY + sy) * zoom, width: rw * zoom, height: rh * zoom } });
  }
} finally {
  await browser?.close();
  srv.stop();
}
