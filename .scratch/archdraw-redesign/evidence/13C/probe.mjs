import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const [mode = 'drawing', baseline] = process.argv.slice(2);
assert.ok(['drawing', 'profile', 'baseline', 'compare', 'series'].includes(mode));
const out = join(import.meta.dirname, 'capture-runs-local', mode);
mkdirSync(out, { recursive: true });
const risk = '기존 카드 값은 복구할 수 없습니다';
const riskDetail = '토큰 발급에 성공하면 카드 번호와 만료일을 지웁니다.\n결제 토큰은 남겨 둡니다.';
const frame = '결제수단 변경';
const home = mkdtempSync(join(tmpdir(), 'archdraw-13c-'));
const browser = await chromium.launch();
const save = (file, data) => writeFileSync(join(out, file), data);
const sessions = [];
const timings = [];

function payment(withDetail) {
  const shape = { type: 'rectangle', width: 200, height: 60, strokeWidth: 1, strokeColor: '#1e1e1e',
    fillStyle: 'solid', backgroundColor: '#dbe4ff', roughness: 0 };
  const text = (id, x, y, text, fontSize = 14) => ({ type: 'text', id, x, y, text, fontSize, strokeColor: '#1e1e1e' });
  const members = [
    text('title', 120, 170, '결제수단 저장소에서 카드 값 삭제', 22),
    text('why', 120, 210, '카드 정보를 직접 보관하지 않도록 결제 토큰만 남깁니다.', 16),
    { ...text('info', 120, 240, '2026-12-19  ·  예시 그림'), strokeColor: '#495057' },
    { ...shape, id: 'billing', x: 120, y: 350, text: '결제수단 관리\n서비스 · 결제 API' },
    { ...shape, id: 'store', x: 680, y: 340, height: 80, backgroundColor: '#c3fae8', part: 'cylinder',
      text: '결제수단 저장소\nDB · PostgreSQL', change: 'CHANGED', risk, ...(withDetail && { riskDetail }) },
    { id: 'erase', type: 'arrow', x: 328, y: 380, startElementId: 'billing', endElementId: 'store',
      text: '카드 값 삭제\n① payment_methods', endArrowhead: 'arrow', strokeColor: '#1971c2', roughness: 0,
      change: [{ name: '카드 값 삭제', kind: 'CHANGED' }] },
    { ...shape, id: 'card', backgroundColor: '#f1f3f5', width: 310, height: 36, x: 120, y: 490 },
    { ...text('contract', 128, 499, '① payment_methods'), fontFamily: 8 },
    { ...text('kind', 358, 499, 'table'), fontFamily: 8 }
  ];
  return [
    { type: 'frame', id: 'payment', name: frame, x: 80, y: 130, width: 1230, height: 500,
      colors: { '#dbe4ff': '서비스', '#c3fae8': '저장소' } },
    ...members.map(el => ({ ...el, frameId: 'payment' }))
  ];
}

async function setup(version, root) {
  const env = { ...process.env, HOME: home, ARCHDRAW_BIN: resolve(root, 'dist/bin.js'), LOG_LEVEL: 'error' };
  const cli = (args, input) => JSON.parse(execFileSync('plugin/skills/archdraw/scripts/archdraw', args,
    { env, input: JSON.stringify(input), maxBuffer: 16 * 1024 * 1024 }));
  const { session, url } = cli(['session', 'start', '--project', process.cwd()]);
  sessions.push(() => cli(['session', 'end', session]));
  const page = await browser.newPage({ viewport: { width: 1500, height: 860 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push([r.url(), r.status()]); });
  page.on('requestfailed', r => errors.push([r.url(), r.failure()?.errorText]));
  const post = async (path, data) => {
    const res = await page.request.post(new URL('/api/' + path, url).href, { data });
    assert.ok(res.ok(), (await res.text()).slice(0, 200));
    return res.json();
  };
  if (mode !== 'drawing') {
    const path = join(homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw');
    const copy = JSON.parse(readFileSync(path)).elements.map(el => ({ ...el, y: el.y + 950 }));
    assert.equal(copy.length, 2731);
    assert.equal((await post('elements/sync', { elements: copy })).count, copy.length);
  }
  const result = cli(['apply', '--session', session, '-'], { create: payment(version === '13C') });
  assert.deepEqual(result.layoutProblems, []);
  save(version + '-apply.json', JSON.stringify(result, null, 2));

  // Time the tab separately from the server's three-second collection window.
  await page.addInitScript(() => {
    const Socket = window.WebSocket;
    window.WebSocket = class extends Socket {
      constructor(...args) {
        super(...args);
        this.addEventListener('message', e => {
          const start = performance.now();
          if (e.data.includes('"export_image_request"')) window.exportStart = start;
        });
      }
    };
    const send = window.fetch;
    window.fetch = (...args) => {
      if (args[0] === '/api/export/image/result') window.tabMs = performance.now() - window.exportStart;
      return send(...args);
    };
  });
  await page.goto(url);
  await page.getByRole('button', { name: 'Sync to Backend', exact: true }).click({ trial: true });
  await page.evaluate(() => document.fonts.ready);
  const origin = await page.locator('.excalidraw').boundingBox();
  const capture = file => page.screenshot({ path: join(out, file + '.png'),
    clip: { x: origin.x + 81, y: origin.y + 131, width: 1228, height: 498 } });
  if (version === '13C') {
    if (mode === 'drawing') {
      const file = join(out, 'payment.excalidraw');
      cli(['export', '--session', session, '--frame', frame, '--out', file, '--force']);
      assert.equal(JSON.parse(readFileSync(file)).elements.find(el => el.id === 'store').riskDetail, riskDetail);
    }
    await page.getByRole('button', { name: 'Show risk details', exact: true }).waitFor();
    await capture('closed');
    await page.getByRole('button', { name: 'Show risk details', exact: true }).click();
    await page.getByText('토큰 발급에 성공하면', { exact: false }).waitFor();
    await page.mouse.move(40, 60);
    await capture('expanded');
  }
  assert.deepEqual(errors, []);
  return { version, page, post, errors, url };
}

async function measure({ version, page, post, errors, url }, format, round, pending) {
  await page.bringToFront();
  await page.evaluate(() => { window.tabMs = null; });
  const sent = page.waitForResponse('**/api/export/image/result');
  const start = performance.now();
  const response = post('export/image', { frame, format })
    .then(({ data }) => ({ data, total: performance.now() - start }));
  assert.ok((await sent).ok());
  const tab = await page.evaluate(() => window.tabMs);
  assert.ok(tab > 0);
  assert.deepEqual(errors, []);
  if (version === '13C') assert.ok(await page.getByRole('button', { name: 'Hide risk details' }).isVisible());
  // Series mode overlaps only the server collection windows, never two renders.
  const verified = response.then(({ data, total }) => {
    assert.ok(total > tab);
    verify(data, { version, format, round, tab: +tab.toFixed(2), total: +total.toFixed(2) });
  });
  if (pending) pending.push(verified);
  else await verified;
  if (mode === 'drawing') {
    const state = await (await page.request.get(new URL('/api/save-state', url).href)).json();
    assert.equal(state.drawings.find(el => el.id === 'payment').state, 'saved');
    save('after-' + format + '.json', JSON.stringify(state, null, 2));
  }
}

function verify(data, row) {
  const { version, round, format } = row;
  const bytes = Buffer.from(data, format === 'png' ? 'base64' : 'utf8');
  if (format === 'svg') {
    assert.ok(data.includes(risk) && data.includes('payment_methods') && !data.includes('토큰 발급'));
  } else {
    assert.equal(bytes.toString('latin1', 12, 16), 'IHDR');
    assert.equal(bytes.readUInt32BE(16), 1230);
    assert.equal(bytes.readUInt32BE(20), 500);
  }
  save(version + '-' + round + '.' + format, bytes);
  row.bytes = bytes.length;
  timings.push(row);
  console.log(row);
  save('timings.json', JSON.stringify({ browser: browser.version(), timings }, null, 2));
}

try {
  const sides = [];
  if (mode === 'compare' || mode === 'series' || mode === 'baseline') {
    assert.ok(baseline, 'Pass the directory containing the built 13B dist/');
    sides.push(await setup('13B', baseline));
  }
  if (mode !== 'baseline') sides.push(await setup('13C', '.'));
  const profiler = mode === 'profile' && await sides[0].page.context().newCDPSession(sides[0].page);
  if (profiler) {
    await profiler.send('Profiler.enable');
    await profiler.send('Profiler.start');
  }
  const formats = ['png', 'svg'];
  for (const side of sides) for (const format of formats) await measure(side, format, 0);
  if (mode === 'compare' || mode === 'series') {
    const samples = mode === 'series' ? 9 : 1;
    for (let group = 0; group < 5; group++) {
      const pending = mode === 'series' ? [] : undefined;
      for (let n = 1; n <= samples; n++) {
        const round = group * samples + n;
        for (const side of sides) for (const format of formats) await measure(side, format, round, pending);
      }
      if (pending) await Promise.all(pending);
    }
  }
  if (profiler) save('export.cpuprofile', JSON.stringify((await profiler.send('Profiler.stop')).profile));
} finally {
  await browser.close();
  for (const end of sessions) end();
}
