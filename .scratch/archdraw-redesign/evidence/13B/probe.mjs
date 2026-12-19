import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [mode = 'drawing', baseline] = process.argv.slice(2);
const out = import.meta.dirname;
const raw = join(out, 'capture-runs-local');
mkdirSync(raw, { recursive: true });
const home = mkdtempSync(join(tmpdir(), 'risk-13b-'));
const browser = await chromium.launch();
const risk = '기존 카드 값은 복구할 수 없습니다';
const gist = '카드 정보를 직접 보관하지 않도록 결제 토큰만 남깁니다.';
const name = '결제수단 변경';
const save = (tag, data) => writeFileSync(join(raw, tag + '.json'), JSON.stringify(data, null, 2));

function payment(old) {
  const shape = { type: 'rectangle', width: 200, height: 60, strokeWidth: 1, strokeColor: '#1e1e1e',
    fillStyle: 'solid', backgroundColor: '#dbe4ff', roughness: 0 };
  const text = (id, x, y, text, fontSize = 14) => ({ type: 'text', id, x, y, text, fontSize, strokeColor: '#1e1e1e' });
  const card = { groupIds: ['contract'], fontFamily: 8 };
  const groupIds = old ? ['store-badge'] : [];
  const members = [
    text('title', 120, 170, '결제수단 저장소에서 카드 값 삭제', 22),
    text('why', 120, 210, gist, 16),
    { ...text('info', 120, 240, '2026-12-19  ·  a2b02f12  ·  예시 그림'), strokeColor: '#495057' },
    { ...shape, id: 'billing', x: 120, y: 350, text: '결제수단 관리\n서비스 · 결제 API' },
    { ...shape, id: 'store', x: 680, y: 340, height: 80, backgroundColor: '#c3fae8', part: 'cylinder',
      text: '결제수단 저장소\nDB · PostgreSQL', change: 'CHANGED', risk: old ? undefined : risk, groupIds },
    { id: 'erase', type: 'arrow', x: 328, y: 380, startElementId: 'billing', endElementId: 'store',
      text: '카드 값 삭제\n① payment_methods', endArrowhead: 'arrow', strokeColor: '#1971c2', roughness: 0,
      change: [{ name: '카드 값 삭제', kind: 'CHANGED' }] },
    { ...shape, ...card, id: 'card', backgroundColor: '#f1f3f5', width: 310, height: 36, x: 120, y: 490 },
    { ...text('contract', 128, 499, '① payment_methods'), ...card },
    { ...text('kind', 358, 499, 'table'), ...card }
  ];
  if (old) members.push(
    { ...shape, id: 'manual', x: 808, y: 310, width: 72, height: 30, groupIds, text: 'RISK', fontSize: 14,
      strokeColor: '#e67700', backgroundColor: '#fff3bf' },
    { ...text('reason', 120, 450, 'RISK  결제수단 저장소: ' + risk), strokeColor: '#e67700' }
  );
  return [
    { type: 'frame', id: 'payment', name, x: 80, y: 130, width: 1230, height: 500,
      colors: { '#dbe4ff': '서비스', '#c3fae8': '저장소' } },
    ...members.map(el => ({ ...el, frameId: 'payment' }))
  ];
}

async function probe(old, round) {
  const root = old ? baseline : '.';
  const env = { ...process.env, HOME: home, ARCHDRAW_BIN: resolve(root, 'dist/bin.js'), LOG_LEVEL: 'error' };
  const cli = (args, input) => JSON.parse(execFileSync('plugin/skills/archdraw/scripts/archdraw', args,
    { env, input: JSON.stringify(input), maxBuffer: 16 * 1024 * 1024 }));
  const { session: key, url } = cli(['session', 'start', '--project', process.cwd()]);
  const page = await browser.newPage({ viewport: { width: 1620, height: 900 } });
  const tag = [mode, old ? '13a' : '13b', round].join('-');
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push([r.url(), r.status()]); });
  page.on('requestfailed', r => errors.push([r.url(), r.failure()?.errorText]));
  const post = async (path, data) => {
    const res = await page.request.post(new URL('/api/' + path, url).href, { data });
    assert.ok(res.ok(), (await res.text()).slice(0, 240));
    return res.json();
  };
  const button = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  const sync = async () => {
    const sent = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
    await button.click();
    const res = await sent;
    assert.ok(res.ok());
    return res.request().postDataJSON().elements;
  };
  try {
    if (mode !== 'drawing') {
      const path = join(homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw');
      const copy = JSON.parse(readFileSync(path)).elements.map(el => ({ ...el, y: el.y + 950 }));
      assert.equal(copy.length, 2731);
      await post('elements/sync', { elements: copy });
    }
    const result = cli(['apply', '--session', key, '-'], { create: payment(old) });
    save(tag + '-apply', result);
    assert.deepEqual(result.layoutProblems, []);
    await page.goto(url);
    await button.click({ trial: true });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(450);
    const origin = await page.locator('.excalidraw').boundingBox();
    const snap = (file, x, y, width, height) => page.screenshot({ path: join(out, file + '.png'),
      clip: { x: origin.x + x, y: origin.y + y, width, height } });
    const inspect = (els, x, y) => {
      const store = els.find(e => e.id === 'store');
      assert.ok(Math.abs(store.x - x) < 2 && Math.abs(store.y - y) < 2);
      const badge = els.find(e => old ? e.id === 'manual' :
        e.customData?.archdraw?.annotationOf === 'store' && e.backgroundColor === '#fff3bf');
      assert.equal(badge.x + badge.width, store.x + store.width);
      assert.equal(badge.y + badge.height, store.y);
      assert.equal(els.find(e => e.containerId === 'erase').originalText, '카드 값 삭제\n① payment_methods');
      assert.equal(els.filter(e => e.text === gist).length, 1);
      assert.equal(els.find(e => e.id === 'kind').text, 'table');
      if (!old) {
        const notes = els.filter(e => e.text === risk);
        assert.equal(notes.length, 1);
        const note = notes[0];
        assert.ok(note.locked && note.x > badge.x + badge.width && note.y + note.height <= store.y);
        assert.ok(note.x + note.width < 1310);
      }
      return { x: store.x, y: store.y, count: els.length };
    };
    const start = inspect(await sync(), 680, 340);
    if (mode === 'drawing') {
      await snap('overview', 81, 131, 1228, 498);
      for (const format of ['png', 'svg']) {
        const { data } = await post('export/image', { frame: name, format });
        if (format === 'png') writeFileSync(join(out, 'payment.png'), Buffer.from(data, 'base64'));
        else {
          assert.ok(data.includes(risk) && data.includes('payment_methods') && data.includes('RISK'));
          writeFileSync(join(raw, 'payment.svg'), data);
        }
      }
    }
    const profiler = mode === 'profile' && await page.context().newCDPSession(page);
    if (profiler) { await profiler.send('Profiler.enable'); await profiler.send('Profiler.start'); }
    await page.mouse.move(origin.x + 780, origin.y + 380);
    await page.mouse.down();
    await page.evaluate(() => {
      window.times = [];
      const tick = t => { window.times.push(t); window.frame = requestAnimationFrame(tick); };
      window.frame = requestAnimationFrame(tick);
    });
    await page.mouse.move(origin.x + 900, origin.y + 420, { steps: 90 });
    const times = await page.evaluate(() => { cancelAnimationFrame(window.frame); return window.times; });
    await page.mouse.up();
    if (profiler) save(tag + '-profile', (await profiler.send('Profiler.stop')).profile);
    await page.mouse.click(origin.x + 1250, origin.y + 700);
    await page.waitForTimeout(500);
    const end = inspect(await sync(), 800, 380);
    if (mode === 'drawing') {
      await page.reload();
      await button.click({ trial: true });
      await page.waitForTimeout(450);
      const restored = await sync();
      inspect(restored, 800, 380);
      save('restored', restored);
      await snap('moved', 81, 131, 1228, 498);
      await post('viewport', { zoom: 2, offsetX: -570, offsetY: -260 });
      await page.waitForTimeout(300);
      await snap('detail', 230, 95, 1160, 410);
    } else {
      assert.ok(start.count > 2731 && end.count > 2731);
      await snap(tag, 70, 120, 1260, 530);
    }
    assert.deepEqual(errors, []);
    const intervals = times.slice(1).map((t, i) => +(t - times[i]).toFixed(2)).sort((a,b) => a-b);
    assert.ok(intervals.length >= 60);
    const p95 = intervals[Math.ceil(intervals.length * .95) - 1];
    save(tag, { browser: browser.version(), tag, start, end, errors, p95, intervals });
    console.log(tag, start, end, p95, intervals.length);
  } finally {
    await page.close();
    cli(['session', 'end', key]);
  }
}
try {
  if (mode === 'drag') {
    for (let run = 1; run <= 5; run++) for (const old of [true, false]) await probe(old, run);
  } else await probe(mode === 'baseline', 0);
} finally { await browser.close(); }
