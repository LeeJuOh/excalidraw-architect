// THROWAWAY: build the A+ per-character width table once in a real tab, and
// print real widths of candidate fixture strings (for picking near-misses).
import fs from 'node:fs';
import { startServer, chromium, prepareElement, FIBER_PROBE, sleep } from './harness.mjs';

const candidates = process.argv.slice(2);
const srv = await startServer();
let browser;
try {
  await srv.api('POST', '/api/elements/batch', { elements: [
    prepareElement({ id: 'b1', type: 'rectangle', x: 40, y: 40, width: 200, height: 60, text: '가나 abc' }),
    prepareElement({ id: 't1', type: 'text', x: 40, y: 140, text: 'mono x', fontFamily: 'comic shanns', fontSize: 14 })
  ] });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto(srv.base);
  await page.waitForFunction(() => document.querySelector('.excalidraw'), null, { timeout: 15000 });
  await sleep(2500);
  await page.evaluate(FIBER_PROBE);
  const out = await page.evaluate(async (candidates) => {
    await document.fonts.load('16px Nunito', 'abc');
    await document.fonts.load('14px "Comic Shanns"', 'abc');
    const ctx = document.createElement('canvas').getContext('2d');
    const w = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
    const NUN = '16px Nunito, Segoe UI Emoji';
    const MONO = '14px Comic Shanns, Segoe UI Emoji';
    const ascii = {}; const mono = {};
    for (let c = 32; c < 127; c++) { const ch = String.fromCharCode(c); ascii[ch] = w(NUN, ch) / 16; mono[ch] = w(MONO, ch) / 14; }
    const syl = '가나다라마바사아자차카타파하주문알림서비스결제승인처리기다시시도회큐에서받는쪽으로화살표항상파선실선우리시스템경계하나만그린다'.split('');
    const hw = syl.map(ch => w(NUN, ch) / 16);
    const els = window.__exApp.scene.getNonDeletedElements();
    const lineHeights = Object.fromEntries(els.filter(e => e.type === 'text').map(e => [e.fontFamily, e.lineHeight]));
    const cand = candidates.map(s => [s, Math.round(w(NUN, s) * 10) / 10, Math.round(w(MONO, s) * 10) / 10]);
    return { ascii, mono, hangulMean: hw.reduce((a, b) => a + b) / hw.length, hangulMin: Math.min(...hw), hangulMax: Math.max(...hw), monoHangul: w(MONO, '가') / 14, lineHeights, cand,
      fontsOk: [document.fonts.check('16px Nunito', 'abc'), document.fonts.check('14px "Comic Shanns"', 'abc')] };
  }, candidates);
  fs.writeFileSync(new URL('./widths.json', import.meta.url), JSON.stringify(out, null, 1));
  console.log('fontsOk', out.fontsOk, 'lineHeights', out.lineHeights, 'hangul em', out.hangulMean.toFixed(3), out.hangulMin.toFixed(3), out.hangulMax.toFixed(3), 'monoHangul', out.monoHangul.toFixed(3));
  console.log('ascii avg lower', (Object.entries(out.ascii).filter(([k]) => /[a-z]/.test(k)).reduce((a, [, v]) => a + v, 0) / 26).toFixed(3), 'upper', (Object.entries(out.ascii).filter(([k]) => /[A-Z]/.test(k)).reduce((a, [, v]) => a + v, 0) / 26).toFixed(3), 'space', out.ascii[' '].toFixed(3), 'W', out.ascii.W.toFixed(3), 'mono a', out.mono.a.toFixed(3));
  for (const c of out.cand) console.log(JSON.stringify(c));
} finally {
  await browser?.close();
  srv.stop();
}
