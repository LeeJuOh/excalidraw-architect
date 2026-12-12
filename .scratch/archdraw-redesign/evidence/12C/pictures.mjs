#!/usr/bin/env node
// Task 12C before-and-after pictures. Boots <repo>/dist/server.js with a
// sandbox HOME, opens a headless Chromium tab, draws two drawings the way the
// MCP process prepares them (prepareElement from the same build), lets the
// tab sync once, and exports each drawing as PNG into <out dir>:
//   changed  주문과 결제: fills, a store part, the three change badges at top
//            left, RISK at top right, a NEW arrow, a removed box and a removed
//            arrow, the frame naming its fills (`colors`).
//   plain    배송 조회: the same fills and no change at all.
// main does not know `colors`, so its pictures show what it does with them.
//
//   node pictures.mjs <repo checkout with a built dist/> <out dir> <prefix>

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(pathToFileURL(path.join(here, '../../../../node_modules/@playwright/test/index.mjs')).href);
const repo = path.resolve(process.argv[2]);
const out = path.resolve(process.argv[3]);
const prefix = process.argv[4] ?? path.basename(repo);
fs.mkdirSync(out, { recursive: true });
const { prepareElement } = await import(pathToFileURL(path.join(repo, 'dist/core/normalize.js')).href);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-12c-pic-')));
const port = 38000 + Math.floor(Math.random() * 1000);
const base = `http://127.0.0.1:${port}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const child = spawn(process.execPath, [path.join(repo, 'dist/server.js')], {
  cwd: repo,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox },
  stdio: ['ignore', 'ignore', 'pipe']
});

const INK = '#1e1e1e';
const S = { strokeWidth: 1, fillStyle: 'solid', roughness: 1, strokeColor: INK };
const box = (f, id, x, y, text, fill, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 60, frameId: f, backgroundColor: fill, text, ...S, ...extra });
const badge = (f, id, x, y, w, text, stroke, fill) => ({ id, type: 'rectangle', x, y, width: w, height: 30, frameId: f, text, fontSize: 14, ...S, strokeColor: stroke, backgroundColor: fill });
const arrow = (f, id, from, to, text, extra = {}) => ({ id, type: 'arrow', x: 0, y: 0, frameId: f, startElementId: from, endElementId: to, endArrowhead: 'arrow', text, ...S, ...extra });
const text = (f, id, x, y, value, extra = {}) => ({ id, type: 'text', x, y, frameId: f, text: value, fontSize: 16, strokeColor: INK, ...extra });
const colors = { '#dbe4ff': '주문', '#c3fae8': '결제', '#e9fac8': '배송' };

const scene = [
  { id: 'c', type: 'frame', name: '주문과 결제 (변경 있음)', x: 0, y: 0, colors },
  text('c', 'c-title', 40, 40, '주문과 결제는 어디서 나뉘나?', { fontSize: 22 }),
  box('c', 'c-order', 40, 160, '주문 API\nservice · order-api', '#dbe4ff'),
  { id: 'c-db', type: 'rectangle', part: 'cylinder', x: 40, y: 410, frameId: 'c', backgroundColor: '#dbe4ff', text: '주문 DB\nDB · PostgreSQL', ...S },
  box('c', 'c-pay', 480, 160, '결제 API\nservice · payment-api', '#c3fae8'),
  badge('c', 'c-pay-changed', 480, 130, 92, 'CHANGED', '#1971c2', '#d0ebff'),
  badge('c', 'c-pay-risk', 608, 130, 72, 'RISK', '#e67700', '#fff3bf'),
  box('c', 'c-pg', 920, 160, 'PG사\nexternal', '#ffffff'),
  box('c', 'c-old', 480, 420, '결제 동기화\nservice · payment-sync', '#c3fae8', { strokeStyle: 'dashed', opacity: 60 }),
  badge('c', 'c-old-removed', 480, 390, 92, 'REMOVED', '#e03131', '#ffe3e3'),
  box('c', 'c-worker', 920, 420, '승인 워커\nworker · payment-worker', '#c3fae8'),
  badge('c', 'c-worker-new', 920, 390, 72, 'NEW', '#2f9e44', '#d3f9d8'),
  arrow('c', 'c-a1', 'c-order', 'c-pay', '결제 요청\nPOST /payments'),
  arrow('c', 'c-a2', 'c-pay', 'c-pg', '승인 요청 NEW\nPOST /v1/approve', { strokeColor: '#2f9e44' }),
  arrow('c', 'c-a3', 'c-order', 'c-db', '주문 저장\nINSERT orders'),
  arrow('c', 'c-a4', 'c-pay', 'c-old', '동기화 REMOVED\nPOST /sync', { strokeColor: '#e03131', strokeStyle: 'dashed', opacity: 60 }),
  arrow('c', 'c-a5', 'c-worker', 'c-pg', '승인 NEW\nPOST /v1/approve', { strokeColor: '#2f9e44' }),
  text('c', 'c-risk', 40, 560, 'RISK  결제 API: 결제는 되돌리기 어렵다', { fontSize: 14, strokeColor: '#e67700' }),

  { id: 'p', type: 'frame', name: '배송 조회 (변경 없음)', x: 0, y: 900, colors },
  text('p', 'p-title', 40, 940, '배송 조회는 어떻게 이어지나?', { fontSize: 22 }),
  box('p', 'p-order', 40, 1060, '주문 API\nservice · order-api', '#dbe4ff'),
  box('p', 'p-ship', 480, 1060, '배송 API\nservice · shipping-api', '#e9fac8'),
  { id: 'p-db', type: 'rectangle', part: 'cylinder', x: 920, y: 1050, frameId: 'p', backgroundColor: '#e9fac8', text: '배송 DB\nDB · PostgreSQL', ...S },
  arrow('p', 'p-a1', 'p-order', 'p-ship', '배송 조회\nGET /shipments'),
  arrow('p', 'p-a2', 'p-ship', 'p-db', '배송 읽기\nSELECT shipments')
];

let browser;
try {
  for (const deadline = Date.now() + 10000; ;) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* booting */ }
    if (Date.now() > deadline) throw new Error('canvas server did not start');
    await sleep(100);
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(base);
  const sync = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await sync.waitFor({ state: 'visible', timeout: 60000 });
  const written = await fetch(`${base}/api/elements/batch`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ elements: scene.map(prepareElement) }) });
  if (!written.ok) throw new Error(await written.text());
  await sleep(1500);
  await sync.click();
  await sleep(2500);
  await page.evaluate(() => document.fonts.ready);
  for (const frame of ['c', 'p']) {
    const exported = await (await fetch(`${base}/api/export/image`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'png', background: true, frame })
    })).json();
    if (!exported.data) throw new Error(JSON.stringify(exported));
    const file = path.join(out, `${prefix}-${frame === 'c' ? 'changed' : 'plain'}.png`);
    fs.writeFileSync(file, Buffer.from(exported.data, 'base64'));
    console.log(file);
  }
} finally {
  await browser?.close();
  child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
