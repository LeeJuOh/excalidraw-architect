// THROWAWAY: probe fonts and fiber access in a real tab.
import { startServer, chromium, prepareElement, FIBER_PROBE, sleep } from './harness.mjs';

const srv = await startServer();
let browser;
try {
  await srv.api('POST', '/api/elements/batch', { elements: [
    prepareElement({ id: 'b1', type: 'rectangle', x: 40, y: 40, width: 200, height: 60, text: '주문 알림 서비스' }),
    prepareElement({ id: 't1', type: 'text', x: 40, y: 140, text: 'WWWW hello' })
  ] });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  const fontReqs = [];
  page.on('request', r => { if (/woff2|ttf|font/i.test(r.url())) fontReqs.push(r.url()); });
  page.on('console', m => { if (m.type() === 'error') console.log('console.error', m.text()); });
  await page.goto(srv.base);
  await page.waitForFunction(() => document.querySelector('.excalidraw'), null, { timeout: 15000 });
  await sleep(3000);
  console.log('fiber', await page.evaluate(FIBER_PROBE));
  const info = await page.evaluate(() => {
    const els = window.__exApp.scene.getNonDeletedElements();
    return {
      n: els.length,
      els: els.map(e => ({ id: e.id, type: e.type, x: e.x, y: e.y, w: e.width, h: e.height, text: e.text, containerId: e.containerId, fontFamily: e.fontFamily })),
      nunito: document.fonts.check('16px Nunito', 'hello'),
      fontsLoaded: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ':' + f.unicodeRange.slice(0, 20)).slice(0, 20),
      apiKeys: Object.keys(window.__exApp).filter(k => /api/i.test(k))
    };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log('font requests', fontReqs.slice(0, 10));
  await page.screenshot({ path: new URL('./shots/probe.png', import.meta.url).pathname });
} finally {
  await browser?.close();
  srv.stop();
}
