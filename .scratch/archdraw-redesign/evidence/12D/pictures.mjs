#!/usr/bin/env node
// Task 12D edge-case pictures. Boots <repo>/dist/server.js with a sandbox
// HOME, opens a headless Chromium tab, draws three drawings the way the MCP
// process prepares them (prepareElement from the same build) and by the
// rules docs/canvas-guide.md gives, lets the tab sync, and then:
//   - exports each drawing as PNG and takes a tab screenshot of each
//   - reads every arrow label back from the tab, as the tab wrapped it
//   - writes a summary: layout problems, labels whose contract number and
//     name are on different lines, and where the legend landed
//
//   two     환불 테이블과 토픽: a table and a topic both named `refunds`, two
//           cards.
//   eight   환불 처리 구조: one Redis as a cache and as a queue, eight cards
//           (one with fields, one with a long name) in two rows, a four-line
//           label down a column, a long contract name two columns across.
//   seq     환불 순서: participants with a role line, `async · ④ name` on
//           one line, the split form with a property word, a long name and a
//           fourth line, four cards. It goes with `eight`, so its contracts
//           keep the numbers and names they have there.
//
//   node pictures.mjs <repo checkout with a built dist/> <out dir>

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(pathToFileURL(path.join(here, '../../../../node_modules/@playwright/test/index.mjs')).href);
const repo = path.resolve(process.argv[2]);
const out = path.resolve(process.argv[3]);
fs.mkdirSync(out, { recursive: true });
const { prepareElement } = await import(pathToFileURL(path.join(repo, 'dist/core/normalize.js')).href);
const { findLayoutProblems } = await import(pathToFileURL(path.join(repo, 'dist/core/layout-check.js')).href);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-12d-pic-')));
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
const MONO = { fontFamily: 'comic shanns', fontSize: 14 };
// The cell formula of the guide; `extra` is what a four-line label adds to the rows under it.
const cell = (column, row, extra = 0) => ({ x: column * 440 + 40, y: row * 260 + 160 + extra });

// One drawing: every element gets the frame id as a prefix and as its frame.
function drawing(f, name, origin, colors, build) {
  const els = [{ id: f, type: 'frame', name, x: origin.x, y: origin.y, ...(colors ? { colors } : {}) }];
  const at = p => ({ x: p.x + origin.x, y: p.y + origin.y });
  const add = el => { els.push({ ...el, id: `${f}-${el.id}`, frameId: f }); return `${f}-${el.id}`; };
  const api = {
    text: (id, x, y, value, extra = {}) => add({ id, type: 'text', ...at({ x, y }), text: value, fontSize: 16, strokeColor: INK, ...extra }),
    box: (id, p, text, fill = '#ffffff', extra = {}) => add({ id, type: 'rectangle', ...at(p), width: 200, height: 60, backgroundColor: fill, text, ...S, ...extra }),
    store: (id, p, text, fill = '#ffffff') => add({ id, type: 'rectangle', part: 'cylinder', ...at({ x: p.x, y: p.y - 10 }), width: 200, height: 80, backgroundColor: fill, text, ...S }),
    queue: (id, p, text, fill = '#ffffff') => add({ id, type: 'rectangle', part: 'queue', ...at(p), width: 200, height: 60, backgroundColor: fill, text, ...S }),
    person: (id, p, text) => add({ id, type: 'ellipse', ...at({ x: p.x, y: p.y - 10 }), width: 200, height: 80, backgroundColor: '#ffffff', text, ...S }),
    arrow: (id, from, to, text, extra = {}) => add({ id: `a-${id}`, type: 'arrow', x: 0, y: 0, startElementId: `${f}-${from}`, endElementId: `${f}-${to}`, endArrowhead: 'arrow', text, ...S, ...extra }),
    line: (id, x, y, points, extra = {}) => add({ id, type: 'line', ...at({ x, y }), points, ...S, ...extra }),
    message: (id, x1, x2, y, text, extra = {}) => add({ id, type: 'arrow', ...at({ x: x1, y }), points: [[0, 0], [x2 - x1, 0]], endArrowhead: 'arrow', text, ...S, ...extra }),
    // The cards under the diagram, by the guide's rule: number order, left to
    // right, 20 apart, a new row 48 lower (or under the tallest card of the
    // row) when the next card would pass the diagram's right edge.
    cards(top, rightEdge, list) {
      let x = 40, y = top, rowHeight = 36;
      for (const card of list) {
        const width = card.wide ? 460 : 300;
        const height = card.fields ? 36 + 12 + card.fields.length * 24 : 36;
        if (x > 40 && x + width > rightEdge) { x = 40; y += rowHeight + 12; rowHeight = 36; }
        const group = [`${f}-card-${card.n}`];
        if (card.fields) add({ id: `card-${card.n}-body`, type: 'rectangle', ...at({ x, y }), width, height, backgroundColor: '#ffffff', groupIds: group, ...S });
        add({ id: `card-${card.n}`, type: 'rectangle', ...at({ x, y }), width, height: 36, backgroundColor: '#f1f3f5', groupIds: group, ...S });
        api.text(`card-${card.n}-name`, x + 12, y + 9, `${card.n} ${card.name}`, { ...MONO, groupIds: group });
        api.text(`card-${card.n}-kind`, x + width - 72, y + 9, card.kind, { ...MONO, groupIds: group });
        (card.fields ?? []).forEach(([value, color], i) =>
          api.text(`card-${card.n}-f${i}`, x + 12, y + 36 + 10 + i * 24, value, { ...MONO, groupIds: group, ...(color ? { strokeColor: color } : {}) }));
        x += width + 20;
        rowHeight = Math.max(rowHeight, height);
      }
      return y + rowHeight;
    }
  };
  build(api);
  return els;
}

const AREAS = { '#dbe4ff': '환불', '#c3fae8': '영수증' };

const two = drawing('two', '환불 테이블과 토픽', { x: 0, y: 0 }, null, d => {
  d.text('title', 40, 40, '환불은 어디에 저장되고 어디로 알려지나?', { fontSize: 22 });
  d.text('gist', 40, 80, '환불 API가 refunds 테이블에 쓰고 같은 이름의 refunds 토픽에 발행한다.');
  d.text('info', 40, 110, '2026-12-13 · example: 12D 점검 그림', { fontSize: 14, strokeColor: '#495057' });
  d.box('api', cell(0, 0), '환불 API\nservice · refund-api');
  d.store('db', cell(1, 0), '환불 DB\nDB · PostgreSQL');
  d.queue('topic', cell(0, 1), '환불 이벤트\ntopic · Kafka');
  d.box('worker', cell(1, 1), '환불 워커\nworker · refund-worker');
  d.arrow('save', 'api', 'db', '환불 저장\n① refunds');
  d.arrow('publish', 'api', 'topic', '환불 발행\nasync\n② refunds', { strokeStyle: 'dashed' });
  d.arrow('deliver', 'topic', 'worker', '전달\nasync\n② refunds', { strokeStyle: 'dashed' });
  d.cards(540, 680, [{ n: '①', name: 'refunds', kind: 'table' }, { n: '②', name: 'refunds', kind: 'topic' }]);
});

const LONG = 'payments.refund.settlement.completed.v2';
const eight = drawing('eight', '환불 처리 구조', { x: 0, y: 900 }, AREAS, d => {
  d.text('title', 40, 40, '환불 한 건은 어떤 구성요소를 거치나?', { fontSize: 22 });
  d.text('gist', 40, 80, '같은 Redis가 주문 요약의 캐시이자 영수증 작업의 큐다. 환불 워커가 정산 뒤의 일을 넘긴다.');
  d.text('info', 40, 110, '2026-12-13 · example: 12D 점검 그림', { fontSize: 14, strokeColor: '#495057' });
  const low = 60; // the four-line label between rows 1 and 2
  d.store('cache', cell(1, 0), '주문 요약 캐시\ncache · Redis', '#dbe4ff');
  d.store('ledger', cell(3, 0), '장부 DB\nDB · PostgreSQL', '#dbe4ff');
  d.person('customer', cell(0, 1), '고객\nperson');
  d.box('api', cell(1, 1), '환불 API\nservice · refund-api', '#dbe4ff');
  d.queue('refunds', cell(2, 1), '환불 이벤트\ntopic · Kafka', '#dbe4ff');
  d.box('worker', cell(3, 1), '환불 워커\nworker · refund-worker', '#dbe4ff');
  d.queue('settled', cell(5, 1), '정산 이벤트\ntopic · Kafka', '#dbe4ff');
  d.store('db', cell(1, 2, low), '환불 DB\nDB · PostgreSQL', '#dbe4ff');
  d.queue('jobs', cell(3, 2, low), '영수증 작업 큐\nqueue · Redis', '#c3fae8');
  d.box('receipts', cell(4, 2, low), '영수증 워커\nworker · receipt-worker', '#c3fae8');
  d.store('receipt-db', cell(5, 2, low), '영수증 DB\nDB · PostgreSQL', '#c3fae8');
  d.arrow('request', 'customer', 'api', '환불 요청 NEW\n① POST /refunds', { strokeColor: '#2f9e44' });
  d.arrow('summary', 'api', 'cache', '주문 요약 조회\n② order:{id}');
  d.arrow('save', 'api', 'db', '환불 저장\n③ refunds');
  d.arrow('publish', 'api', 'refunds', '환불 발행\nasync · idempotent\n④ refunds', { strokeStyle: 'dashed' });
  d.arrow('deliver', 'refunds', 'worker', '전달\nasync\n④ refunds', { strokeStyle: 'dashed' });
  d.arrow('ledger', 'worker', 'ledger', '정산 기록\n⑤ ledgers');
  d.arrow('settled', 'worker', 'settled', `정산 완료 발행\nasync · at-least-once\n⑥ ${LONG}`, { strokeStyle: 'dashed' });
  d.arrow('enqueue', 'worker', 'jobs', '영수증 작업 적재\nasync\n⑦ receipt-jobs\nunknown: 재시도 횟수', { strokeStyle: 'dashed' });
  d.arrow('take', 'jobs', 'receipts', '전달\nasync\n⑦ receipt-jobs', { strokeStyle: 'dashed' });
  d.arrow('receipt', 'receipts', 'receipt-db', '영수증 저장\n⑧ receipts');
  d.cards(880, 2440, [
    { n: '①', name: 'POST /refunds', kind: 'API', fields: [['REQUEST'], ['  orderId: uuid'], ['+ amount: long  // 원', '#2f9e44'], ['RESPONSE 202'], ['  refundId: uuid']] },
    { n: '②', name: 'order:{id}', kind: 'key' },
    { n: '③', name: 'refunds', kind: 'table' },
    { n: '④', name: 'refunds', kind: 'topic' },
    { n: '⑤', name: 'ledgers', kind: 'table' },
    { n: '⑥', name: LONG, kind: 'topic', wide: true },
    { n: '⑦', name: 'receipt-jobs', kind: 'list' },
    { n: '⑧', name: 'receipts', kind: 'table' }
  ]);
});

const seq = drawing('seq', '환불 순서', { x: 0, y: 2300 }, null, d => {
  d.text('title', 40, 40, '환불 한 건은 어떤 순서로 처리되나?', { fontSize: 22 });
  d.text('gist', 40, 80, 'API는 저장하고 발행한 뒤 바로 답한다. 정산은 워커가 뒤에서 한다.');
  d.text('info', 40, 110, '2026-12-13 · example: 12D 점검 그림', { fontSize: 14, strokeColor: '#495057' });
  // The receiver of the long name stands one column further (column 5 is empty).
  const columns = { customer: 0, api: 1, refunds: 2, worker: 3, db: 4, settled: 6 };
  d.person('customer', cell(0, 0), '고객\nperson');
  d.box('api', cell(1, 0), '환불 API\nservice · refund-api');
  d.queue('refunds', cell(2, 0), '환불 이벤트\ntopic · Kafka');
  d.box('worker', cell(3, 0), '환불 워커\nworker · refund-worker');
  d.store('db', cell(4, 0), '환불 DB\nDB · PostgreSQL');
  d.queue('settled', cell(6, 0), '정산 이벤트\ntopic · Kafka');
  const x = name => columns[name] * 440 + 140;
  const bottom = 1010;
  for (const name of Object.keys(columns)) d.line(`life-${name}`, x(name), 240, [[0, 0], [0, bottom - 240]], { strokeColor: '#adb5bd' });
  const sync = { endArrowhead: 'triangle' };
  const reply = { strokeStyle: 'dashed' };
  d.message('m1', x('customer'), x('api'), 300, '1. 환불 요청\nPOST /refunds', sync);
  d.message('m2', x('api'), x('db'), 390, '2. 환불 저장\n③ refunds', sync);
  d.message('m3', x('api'), x('refunds'), 480, '3. 환불 발행\nasync · ④ refunds');
  d.message('m4', x('api'), x('customer'), 570, 'return · 202 refundId', reply);
  d.message('m5', x('refunds'), x('worker'), 660, '4. 전달\nasync · ④ refunds');
  d.message('m6', x('worker'), x('db'), 750, '5. 정산 기록\n⑤ ledgers', sync);
  d.message('m7', x('worker'), x('settled'), 880, `6. 정산 완료 발행\nasync · at-least-once\n⑥ ${LONG}\nunknown: 재시도 횟수`);
  d.cards(bottom + 40, 2880, [
    { n: '③', name: 'refunds', kind: 'table' },
    { n: '④', name: 'refunds', kind: 'topic' },
    { n: '⑤', name: 'ledgers', kind: 'table' },
    { n: '⑥', name: LONG, kind: 'topic', wide: true }
  ]);
});

const DRAWINGS = { two, eight, seq };
const post = async (route, body) => {
  const res = await fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${route}: ${JSON.stringify(json).slice(0, 400)}`);
  return json;
};

let browser;
try {
  for (const deadline = Date.now() + 10000; ;) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* booting */ }
    if (Date.now() > deadline) throw new Error('canvas server did not start');
    await sleep(100);
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 2600, height: 1500 } });
  if (process.env.DEBUG_TAB) page.on('console', m => console.error('[tab]', m.type(), m.text().slice(0, 300)));
  if (process.env.DEBUG_TAB) page.on('pageerror', e => console.error('[tab error]', String(e).slice(0, 500)));
  await page.goto(base);
  const sync = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await sync.waitFor({ state: 'visible', timeout: 60000 });

  const summary = {};
  for (const [name, els] of Object.entries(DRAWINGS)) {
    const written = await post('/api/elements/batch', { elements: els.map(prepareElement) });
    summary[name] = { layoutProblems: written.layoutProblems ?? [] };
  }
  await sleep(1500);
  await sync.click();
  await sleep(2500);
  await page.evaluate(() => document.fonts.ready);

  const all = (await (await fetch(`${base}/api/elements`)).json()).elements;
  const byId = new Map(all.map(el => [el.id, el]));
  for (const name of Object.keys(DRAWINGS)) {
    // An arrow label as the tab wrapped it: one entry per line on the screen.
    const labels = all
      .filter(el => el.type === 'text' && el.containerId && byId.get(el.containerId)?.type === 'arrow' && byId.get(el.containerId)?.frameId === name)
      .map(el => ({ arrow: el.containerId, lines: String(el.text).split('\n') }));
    // A written line with a contract number has to be one line in the tab
    // too, whole: a number with part of its name behind it is parted as well.
    const written = new Map(DRAWINGS[name].filter(el => el.type === 'arrow').map(el => [el.id, String(el.text).split('\n')]));
    const parted = labels
      .filter(l => (written.get(l.arrow) ?? []).some(line => /[①-⑳]/.test(line) && !l.lines.includes(line)))
      .map(l => l.arrow);
    const cards = all.filter(el => el.frameId === name && /-card-[①-⑳]$/.test(el.id));
    // The line an arrow shows beside its label, from the tab's own label
    // size: the server's check lays the label out again from its estimate.
    // The arrows here are straight and level or upright. 35.24 is the
    // server's threshold and 5 the padding the label masks.
    const lineShown = all
      .filter(el => el.type === 'text' && el.containerId && byId.get(el.containerId)?.type === 'arrow' && byId.get(el.containerId)?.frameId === name)
      .map(label => {
        const arrow = byId.get(label.containerId);
        const [dx, dy] = arrow.points.at(-1);
        const level = Math.abs(dx) >= Math.abs(dy);
        return { arrow: arrow.id, px: Math.round(((level ? Math.abs(dx) - label.width : Math.abs(dy) - label.height) / 2 - 5) * 10) / 10 };
      });
    // A card's kind stands clear of its name and inside the band, by the tab's text widths.
    const cardText = cards.map(band => {
      const cardName = byId.get(`${band.id}-name`);
      const kind = byId.get(`${band.id}-kind`);
      return { card: band.id, gap: Math.round(kind.x - (cardName.x + cardName.width)), kindInside: Math.round(band.x + band.width - (kind.x + kind.width)) };
    });
    const legend = all.filter(el => el.frameId === name && el.id.includes('~legend'));
    const below = Math.max(...all.filter(el => el.frameId === name && /-card-/.test(el.id)).map(el => el.y + (el.height ?? 0)));
    Object.assign(summary[name], {
      arrowLabels: labels,
      numberPartedFromName: parted,
      leastLineShown: Math.min(...lineShown.map(l => l.px)),
      lineShownTooShort: lineShown.filter(l => l.px < 35.24),
      cardNameCoversKind: cardText.filter(c => c.gap < 8 || c.kindInside < 8).map(c => c.card),
      cards: cards.length,
      cardRows: [...new Set(cards.map(el => el.y))].length,
      legend: legend.filter(el => el.type === 'text').map(el => el.text),
      legendTop: Math.min(...legend.map(el => el.y)),
      lowestCardBottom: below,
      legendBelowCards: Math.min(...legend.map(el => el.y)) > below
    });
    const exported = await post('/api/export/image', { format: 'png', background: true, frame: name });
    if (!exported.data) throw new Error(JSON.stringify(exported));
    fs.writeFileSync(path.join(out, `export-${name}.png`), Buffer.from(exported.data, 'base64'));
    // The tab itself, zoomed to this drawing.
    await post('/api/viewport', { scrollToElementIds: [name] });
    await sleep(1200);
    await page.screenshot({ path: path.join(out, `tab-${name}.png`) });
  }
  // The server's whole layout check over what the tab synced back: the
  // sizes and line breaks are the tab's now, not the server's estimate.
  summary.afterSync = { layoutProblems: findLayoutProblems(all.filter(el => !el.isDeleted)) };
  fs.writeFileSync(path.join(out, 'pictures.json'), JSON.stringify(summary, null, 2) + '\n');
  for (const [name, s] of Object.entries(summary)) {
    console.log(name, JSON.stringify({ layoutProblems: s.layoutProblems, numberPartedFromName: s.numberPartedFromName, leastLineShown: s.leastLineShown, lineShownTooShort: s.lineShownTooShort, cardNameCoversKind: s.cardNameCoversKind, cards: s.cards, cardRows: s.cardRows, legend: s.legend, legendBelowCards: s.legendBelowCards }));
  }
} finally {
  await browser?.close();
  child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
