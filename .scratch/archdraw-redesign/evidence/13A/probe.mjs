import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';

const out = import.meta.dirname;
const dataDir = join(out, 'capture-runs-local');
mkdirSync(dataDir, { recursive: true });
const snapshot = name => JSON.parse(readFileSync(join(homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b', name + '.excalidraw'))).elements;
const [mode, baseline, runs = 5] = process.argv.slice(2);
const browser = mode === 'live' ? null : await chromium.launch();
const session = (root, ...args) => {
  const env = { ...process.env, ARCHDRAW_BIN: resolve(root, 'dist/bin.js'), LOG_LEVEL: 'error', HOME: home };
  return JSON.parse(execFileSync('plugin/skills/archdraw/scripts/archdraw', ['session', ...args], { env }));
};
const home = mode === 'live' ? homedir() : mkdtempSync(join(tmpdir(), 'canvas-13a-'));
function payment(old, variant = 'payment') {
  const x = variant === 'payment' ? 2240 : 6120;
  const row = snapshot('2026-12-19_090455Z_payment-badge-comparison')
    .filter(e => e.y >= 120 && e.y <= 195 && e.x >= x && e.x < x + 1520 && ['rectangle','arrow'].includes(e.type))
    .filter(e => old || e.label?.text !== 'CHANGED');
  return row.map(e => {
    if (!old && e.type === 'arrow') e.label.text = e.label.text.replace(/ CHANGED\n/, '\n');
    const change = old || variant === 'payment-control' || e.label?.text === 'RISK' ? undefined :
      e.type === 'arrow' ? [{ name: e.label.text.split('\n')[0], kind: 'CHANGED' }] : 'CHANGED';
    return { ...e, x: e.x - x + 50, y: e.y + 90, frameId: null, change };
  });
}
function orders(old) {
  const style = { type: 'rectangle', width: 200, height: 80, strokeWidth: 1, roughness: 0, fillStyle: 'solid', backgroundColor: '#dbe4ff' };
  return [
    { ...style, id: 'client', x: 100, y: 300, label: { text: '주문 화면', fontFamily: 6 } },
    { ...style, id: 'service', x: 680, y: 300, label: { text: '주문 서비스', fontFamily: 6 },
      groupIds: old ? ['manual-order'] : [], change: old ? undefined : 'CHANGED' },
    { id: 'calls', type: 'arrow', x: 308, y: 340, start: { id: 'client' }, end: { id: 'service' }, endArrowhead: 'arrow',
      label: { text: (old ? '주문 생성·취소 NEW' : '주문 생성 · 주문 취소') + '\nPOST /orders\nDELETE /orders/:id', fontSize: 14, fontFamily: 6 },
      change: old ? undefined : [{ name: '주문 취소', kind: 'NEW' }] },
    ...old ? [{ ...style, id: 'manual', groupIds: ['manual-order'], x: 680, y: 270, width: 92, height: 30,
      label: { text: 'CHANGED', fontSize: 14, fontFamily: 6 }, strokeColor: '#1971c2', backgroundColor: '#d0ebff' }] : []
  ];
}

function showComparison() {
  const { url, session: key } = session('.', 'start', '--project', process.cwd());
  const frame = (id, name, y, elements, dy, height = 260) => [
    { type: 'frame', id, name, x: 10, y, width: 1620, height },
    ...elements.map(e => ({ ...e, frameId: id, id: id + e.id, y: e.y + dy, groupIds: e.groupIds?.map(g => id + g),
      start: e.start && { id: id + e.start.id }, end: e.end && { id: id + e.end.id } }))
  ];
  const create = [
    ...frame('old', '기존 그림  ·  주문 생성과 취소', 90, orders(true), -120),
    ...frame('new', '13A  ·  주문 취소만 추가', 410, orders(false), 200),
    ...frame('past', '기존 그림  ·  결제 흐름', 750, payment(true), 580, 325),
    ...frame('now', '13A  ·  결제 흐름', 1160, payment(false), 990, 325)
  ];
  const result = JSON.parse(execFileSync('plugin/skills/archdraw/scripts/archdraw', ['apply', '--session', key],
    { env: { ...process.env, ARCHDRAW_BIN: resolve('dist/bin.js'), LOG_LEVEL: 'error' }, input: JSON.stringify({ create }) }));
  console.log(JSON.stringify({ url, key, count: result.created, problems: result.layoutProblems }));
}

async function probe(old, name, run) {
  const root = old ? baseline : '.';
  const { url, session: key } = session(root, 'start', '--project', process.cwd());
  const page = await browser.newPage({ viewport: { width: 1620, height: 900 } });
  const tag = [name, old ? 'main' : '13a', run].join('-');
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('response', r => { if (r.status() >= 400) errors.push([r.url(), r.status()]); });
  const post = async (path, data) => {
    const r = await page.request.post(new URL('/api/elements/' + path, url).href, { data });
    assert.ok(r.ok(), (await r.text()).slice(0, 300));
    return r.json();
  };
  try {
    const dragging = name === 'drag' || name === 'profile';
    if (dragging) {
      const copy = snapshot('session31-q12-steps-v1').map(e => ({ ...e, y: e.y + 950 }));
      assert.equal(copy.length, 2731);
      await post('sync', { elements: copy });
    }
    const row = name.startsWith('payment');
    const input = row ? payment(old, name) : orders(old);
    const response = await post('batch', { elements: input });
    await page.goto(url);
    const button = page.getByRole('button', { name: 'Sync to Backend', exact: true });
    await button.waitFor();
    await button.click({ trial: true });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
    const sync = async () => {
      const sent = page.waitForRequest(r => r.url().endsWith('/api/elements/sync') && r.method() === 'POST');
      await button.click();
      const r = await sent;
      assert.ok((await r.response()).ok());
      return r.postDataJSON().elements;
    };
    const initial = await sync();
    const origin = await page.locator('.excalidraw').boundingBox();
    const snap = () => page.screenshot({ path: join(out, tag + '.png'), clip: {
      x: origin.x + (row ? 20 : 70), y: origin.y + (row ? 182 : 200), width: row ? 1580 : 970, height: row ? 170 : 270
    } });
    const badges = els => els.filter(e => e.customData?.archdraw?.annotationOf && e.type === 'rectangle');
    const targets = input.filter(e => e.change).map(e => e.id).sort();
    assert.deepEqual(badges(initial).map(e => e.customData.archdraw.annotationOf).sort(), targets);
    if (!dragging) {
      await snap();
      writeFileSync(join(dataDir, tag + '.json'), JSON.stringify({ problems: response.layoutProblems, elements: initial }, null, 2));
      console.log(tag, response.layoutProblems, errors);
      assert.deepEqual(errors, []);
      assert.deepEqual(response.layoutProblems, row && name !== 'payment'
        ? [{ kind: 'arrow_label_hides_line', arrowId: input.find(e => e.type === 'arrow').id }] : []);
      return;
    }
    assert.ok(initial.length >= 2734);
    const profile = name === 'profile' && await page.context().newCDPSession(page);
    if (profile) {
      await profile.send('Profiler.enable');
      await profile.send('Profiler.start');
    }
    const x = origin.x + 780, y = origin.y + 340;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.evaluate(() => {
      window.frames13 = [];
      function frame(t) { window.frames13.push(t); window.handle13 = requestAnimationFrame(frame); }
      window.handle13 = requestAnimationFrame(frame);
    });
    await page.mouse.move(x + 120, y + 40, { steps: 90 });
    const frames = await page.evaluate(() => { cancelAnimationFrame(window.handle13); return window.frames13; });
    await page.mouse.up();
    if (profile) {
      const sample = await profile.send('Profiler.stop');
      writeFileSync(join(dataDir, tag + '.cpuprofile'), JSON.stringify(sample.profile));
    }
    await page.waitForTimeout(550);
    const final = await sync();
    const box = final.find(e => e.id === 'service');
    assert.ok(Math.abs(box.x - 800) < 2 && Math.abs(box.y - 340) < 2, JSON.stringify(box));
    if (old) {
      assert.equal(final.find(e => e.id === 'manual').x, box.x);
    } else {
      assert.equal(badges(final).length, 2);
      assert.equal(badges(final).find(e => e.customData.archdraw.annotationOf === 'service').x, box.x);
      const callX = els => badges(els).find(e => e.customData.archdraw.annotationOf === 'calls').x;
      assert.ok(Math.abs(callX(final) - callX(initial) - 60) < 2);
    }
    await snap();
    const intervals = frames.slice(1).map((t, i) => +(t - frames[i]).toFixed(2)).sort((a,b) => a-b);
    assert.ok(intervals.length >= 60);
    assert.deepEqual(errors, []);
    const p95 = intervals[Math.ceil(intervals.length * .95) - 1];
    const result = { tag, p95, x: box.x, y: box.y, count: final.length, errors, intervals };
    writeFileSync(join(dataDir, tag + '.json'), JSON.stringify(result));
    console.log(tag, p95, intervals.length, box.x, box.y, errors);
  } finally {
    await page.close();
    session(root, 'end', key);
  }
}
try {
  if (mode === 'live') showComparison();
  else if (mode === 'baseline') await probe(true, 'drag', 0);
  else if (mode === 'profile') await probe(false, 'profile', 0);
  else if (mode === 'drag') {
    for (let n = 1; n <= runs; n++) for (const old of [true, false]) await probe(old, mode, n);
  } else {
    for (const name of ['orders', 'payment']) await probe(mode === 'main', name, 1);
    if (mode === '13a') for (const name of ['payment-control', 'payment-long']) await probe(false, name, 1);
  }
} finally { await browser?.close(); }
