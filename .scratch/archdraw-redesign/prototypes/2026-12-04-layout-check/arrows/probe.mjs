// THROWAWAY probe: does the tab keep the server's arrow points (straight,
// elbow, curved), and where does it put a bound arrow label?
import { startServer, chromium, prepareElement, FIBER_PROBE, sleep } from '../harness.mjs';
const box = (id, x, y, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 60, ...extra });
const els = [
  box('pa', 0, 0, { text: 'A' }), box('pb', 400, 200, { text: 'B' }),
  { id: 'e_elbow_bound', type: 'arrow', x: 0, y: 0, startElementId: 'pa', endElementId: 'pb', elbowed: true, text: 'elbow bound' },
  box('pc', 0, 400, { text: 'C' }), box('pd', 400, 600, { text: 'D' }),
  { id: 'e_straight_bound', type: 'arrow', x: 0, y: 0, startElementId: 'pc', endElementId: 'pd', text: 'straight bound label' },
  { id: 'e_curve3', type: 'arrow', x: 800, y: 100, points: [[0, 0], [150, -80], [300, 0]], roundness: { type: 2 }, text: 'curve3' },
  { id: 'e_curve4', type: 'arrow', x: 800, y: 300, points: [[0, 0], [100, -80], [200, 80], [300, 0]], roundness: { type: 2 }, text: 'curve4' },
  { id: 'e_elbow_free', type: 'arrow', x: 800, y: 500, points: [[0, 0], [300, 150]], elbowed: true, text: 'elbow free' },
  { id: 'e_elbow_free3', type: 'arrow', x: 800, y: 700, points: [[0, 0], [150, 0], [150, 150], [300, 150]], elbowed: true },
  box('pe', 1300, 0), box('pf', 1300, 300),
  { id: 'e_curve_bound', type: 'arrow', x: 0, y: 0, startElementId: 'pe', endElementId: 'pf', roundness: { type: 2 }, text: 'curve bound' },
  { id: 'e_poly4', type: 'arrow', x: 1300, y: 500, points: [[0, 0], [0, 100], [300, 100], [300, 200]], text: 'poly4 label' },
  { id: 'e_poly3', type: 'arrow', x: 1300, y: 800, points: [[0, 0], [150, 100], [300, 0]], text: 'poly3' },
  { id: 'e_vert', type: 'arrow', x: 1800, y: 0, points: [[0, 0], [0, 200]], text: 'async · payment.paid long label for wrap test' }
];
const srv = await startServer();
let browser;
try {
  const r = await srv.api('POST', '/api/elements/batch', { elements: els.map(prepareElement) });
  if (r.status !== 200) throw new Error(JSON.stringify(r.json).slice(0, 400));
  const stored = (await srv.api('GET', '/api/elements')).json.elements;
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(srv.base);
  await page.waitForFunction(FIBER_PROBE, null, { timeout: 15000, polling: 200 });
  await page.waitForFunction(n => window.__exApp.scene.getNonDeletedElements().length >= n, stored.length, { timeout: 20000 });
  await sleep(1500);
  const tab = await page.evaluate(() => window.__exApp.scene.getNonDeletedElements().map(e => ({ id: e.id, type: e.type, x: e.x, y: e.y, w: e.width, h: e.height, points: e.points, elbowed: e.elbowed, roundness: e.roundness, containerId: e.containerId, text: e.text, fontSize: e.fontSize, fontFamily: e.fontFamily, sb: e.startBinding?.elementId, eb: e.endBinding?.elementId })));
  const tById = new Map(tab.map(e => [e.id, e]));
  for (const s of stored.filter(e => e.type === 'arrow')) {
    const t = tById.get(s.id);
    const lab = tab.find(e => e.containerId === s.id);
    console.log(s.id, '\n  server', s.x.toFixed(1), s.y.toFixed(1), JSON.stringify(s.points.map(p => p.map(v => +v.toFixed(1)))), 'elbowed', s.elbowed, 'round', JSON.stringify(s.roundness), 'label', JSON.stringify(s.label),
      '\n  tab   ', t.x.toFixed(1), t.y.toFixed(1), JSON.stringify(t.points.map(p => p.map(v => +v.toFixed(1)))), 'elbowed', t.elbowed, 'round', JSON.stringify(t.roundness), t.sb, t.eb, 'wh', t.w.toFixed(1), t.h.toFixed(1),
      lab ? `\n  label  x${lab.x.toFixed(1)} y${lab.y.toFixed(1)} w${lab.w.toFixed(1)} h${lab.h.toFixed(1)} fs${lab.fontSize} ff${lab.fontFamily} ${JSON.stringify(lab.text)}` : '');
  }
  await page.screenshot({ path: new URL('./shots/probe.png', import.meta.url).pathname });
} finally {
  await browser?.close();
  srv.stop();
}
