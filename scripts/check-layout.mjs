#!/usr/bin/env node
// Layout problems in draw responses (PR 03). Drives a real `dist/server.js`
// canvas over HTTP, plus the pure layout-check module from `dist/core`. HOME
// points at a sandbox so the session record does not touch the user's
// canvases. No browser: the two fixtures carry answers checked in a real tab.

import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path, { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as boxFixture from './layout-fixture.mjs';
import * as arrowFixture from './layout-fixture-arrows.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(repoRoot, 'dist');
const { findLayoutProblems, layoutProblemsFor, layoutProblemIds, describeLayoutProblems } =
  await import(pathToFileURL(join(dist, 'core', 'layout-check.js')).href);
const { prepareElement, prepareElementUpdate } = await import(pathToFileURL(join(dist, 'core', 'normalize.js')).href);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-layout-')));
const port = 38000 + Math.floor(Math.random() * 2000);
const base = `http://127.0.0.1:${port}`;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function startServer() {
  const child = spawn(process.execPath, [join(dist, 'server.js')], {
    cwd: repoRoot,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox },
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`${base}/health`)).ok) return child;
    } catch { /* booting */ }
    await sleep(100);
  }
  child.kill();
  throw new Error(`canvas server did not start: ${stderr}`);
}

const api = (method, route, body) => apiAt(base, method, route, body);

async function apiAt(url, method, route, body) {
  const response = await fetch(`${url}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}

const clear = () => api('DELETE', '/api/elements/clear');
const all = async () => (await api('GET', '/api/elements')).json.elements;
const get = async id => (await api('GET', `/api/elements/${id}`)).json.element;
const create = (inputs, extra = {}) => api('POST', '/api/elements/batch', { elements: inputs.map(prepareElement), ...extra });
const update = async (id, updates) => {
  const existing = await get(id);
  const { id: _id, ...body } = prepareElementUpdate(id, updates, existing.type);
  return api('PUT', `/api/elements/${id}`, body);
};
const syncScene = elements => api('POST', '/api/elements/sync', { elements });

const box = (id, x, y, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 60, ...extra });
const frame = (id, x, y, width, height) => ({ id, type: 'frame', name: id, x, y, width, height });

// ---- fixtures ----

const KIND = {
  overlap: 'overlap', label: 'label_overflow', frame: 'outside_frame', text: 'text_overlap',
  a: 'arrow_label_overlap', b: 'arrow_through_shape', b2: 'arrow_through_text', d: 'arrow_label_hides_line'
};

// Per case: must-find kinds found or missed, and kinds found that the case
// does not expect. An arrow the server cannot see is reported as unchecked.
function score(cases, problems) {
  const caseOf = new Map();
  for (const c of cases) for (const el of c.els) caseOf.set(el.id, c.id);
  const predicted = new Map(cases.map(c => [c.id, new Set()]));
  const stray = [];
  for (const p of problems) {
    const owners = new Set(layoutProblemIds(p).filter(id => caseOf.has(id)).map(id => caseOf.get(id)));
    if (owners.size === 0) stray.push(p);
    for (const c of owners) predicted.get(c).add(p.kind);
  }
  const found = [], missed = [], falseFinds = [], unchecked = [];
  for (const c of cases) {
    const expected = new Set(c.expect.map(k => KIND[k]));
    const got = predicted.get(c.id);
    for (const kind of expected) {
      if (got.has(kind)) found.push(`${c.id}:${kind}`);
      else if (got.has('arrow_unchecked')) unchecked.push(`${c.id}:${kind}`);
      else missed.push(`${c.id}:${kind}`);
    }
    for (const kind of got) {
      if (expected.has(kind)) continue;
      if (kind === 'arrow_unchecked' && [...expected].some(k => !got.has(k))) continue;
      falseFinds.push(`${c.id}:${kind}`);
    }
  }
  for (const p of stray) falseFinds.push(`stray:${JSON.stringify(p)}`);
  return { found, missed, falseFinds, unchecked };
}

const report = (name, s) =>
  console.log(`  ${name}: found ${s.found.length}, missed ${s.missed.length}${s.missed.length ? ` (${s.missed.join(', ')})` : ''}, ` +
    `unchecked ${s.unchecked.length}${s.unchecked.length ? ` (${s.unchecked.join(', ')})` : ''}, ` +
    `false ${s.falseFinds.length}${s.falseFinds.length ? ` (${s.falseFinds.join(', ')})` : ''}`);

let boxStore = [];
let arrowStore = [];

async function boxFixtureMeetsTheBar() {
  const created = await create(boxFixture.fixtureElements());
  assert.equal(created.status, 200, JSON.stringify(created.json).slice(0, 300));
  // `post` stands in for a user drag. The frames go back to the size the
  // fixture declared, as a user resize would: the server grows a frame on
  // every agent write, and with the width table F2's text already fits.
  const declared = new Map(boxFixture.fixtureElements().filter(el => el.type === 'frame').map(f => [f.id, f]));
  const edited = (await all()).map(el => {
    const frame = declared.get(el.id);
    const moved = frame ? { ...el, x: frame.x, y: frame.y, width: frame.width, height: frame.height } : el;
    return { ...moved, ...(boxFixture.post[el.id] ?? {}) };
  });
  assert.equal((await syncScene(edited)).status, 200);
  boxStore = await all();
  const s = score(boxFixture.fixtureCases, findLayoutProblems(boxStore));
  report('33-case fixture', s);
  assert.equal(s.found.length, 20, `must find all 20: missed ${s.missed.join(', ')}`);
  assert.ok(s.falseFinds.length <= 1, `at most 1 false finding: ${s.falseFinds.join(', ')}`);
}

async function arrowFixtureMeetsTheBar() {
  const created = await create(arrowFixture.fixtureElements());
  assert.equal(created.status, 200, JSON.stringify(created.json).slice(0, 300));
  arrowStore = await all();
  const s = score(arrowFixture.fixtureCases, findLayoutProblems(arrowStore));
  report('38-case arrow fixture', s);
  assert.equal(s.found.length, 15, `must find 15 of 16: missed ${[...s.missed, ...s.unchecked].join(', ')}`);
  assert.deepEqual(s.missed, [], 'the one not found is reported as arrow_unchecked');
  assert.equal(s.unchecked.length, 1);
  assert.deepEqual(s.falseFinds, [], 'no false finding');
}

// ---- draw responses ----

async function batchReportsItsOverlap() {
  const res = await create([frame('f', 0, 0, 800, 400), box('a', 40, 40, { text: 'Order', frameId: 'f' }), box('b', 200, 60, { text: 'Payment', frameId: 'f' })]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.deepEqual(res.json.layoutProblems, [{ kind: 'overlap', ids: ['a', 'b'] }]);

  const fixed = await update('b', { x: 400 });
  assert.deepEqual(fixed.json.layoutProblems, [], 'an update that fixes the overlap reports nothing');
  const again = await update('b', { x: 220 });
  assert.deepEqual(again.json.layoutProblems, [{ kind: 'overlap', ids: ['a', 'b'] }]);
}

async function untouchedProblemsAreNotRepeated() {
  await create([frame('f', 0, 0, 1200, 600), box('a', 40, 40, { frameId: 'f' }), box('b', 200, 60, { frameId: 'f' })]);
  const elsewhere = await create([box('e', 800, 400, { text: 'Ledger', frameId: 'f' })]);
  assert.deepEqual(elsewhere.json.layoutProblems, [], 'a write elsewhere in the drawing leaves the user placement alone');
  const single = await api('POST', '/api/elements', prepareElement(box('g', 800, 200, { frameId: 'f' })));
  assert.deepEqual(single.json.layoutProblems, []);
  const touching = await update('a', { strokeColor: '#1971c2' });
  assert.deepEqual(touching.json.layoutProblems, [{ kind: 'overlap', ids: ['a', 'b'] }], 'a write to one of them reports it');
  const otherDrawing = await create([box('h', 40, 40)]);
  assert.deepEqual(otherDrawing.json.layoutProblems, [], 'elements of another drawing are not compared');
}

async function copiesReportNothing() {
  const res = await create([box('a', 0, 0), box('b', 100, 20)], { copy: true });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.deepEqual(res.json.layoutProblems, []);
}

async function labelGrowthAndFrameClipAreReported() {
  const long = 'Payment gateway adapter for card and bank transfers';
  const res = await create([frame('f', 0, 0, 600, 300), box('a', 40, 40, { text: long, frameId: 'f' }), box('b', 40, 112, { frameId: 'f' })]);
  assert.deepEqual(res.json.layoutProblems, [
    { kind: 'overlap', ids: ['a', 'b'] },
    { kind: 'label_overflow', id: 'a' }
  ]);
  // The user drags b past the border; a write that does not move b keeps the frame.
  await syncScene((await all()).map(el => el.id === 'b' ? { ...el, x: 500 } : el));
  const recoloured = await update('b', { strokeColor: '#1971c2' });
  assert.deepEqual(recoloured.json.layoutProblems, [{ kind: 'outside_frame', id: 'b', frameId: 'f' }]);
}

// The badge as docs/canvas-guide.md gives it, read from the guide's own
// sentence, so this check follows whatever size the guide sets.
const BADGE = (() => {
  const guide = fs.readFileSync(join(repoRoot, 'docs', 'canvas-guide.md'), 'utf8');
  const m = guide.match(/A\s+badge\s+is\s+a\s+(\d+)x(\d+)\s+box\s+with\s+the\s+badge\s+as\s+its\s+(\d+)px\s+label/);
  assert.ok(m, 'docs/canvas-guide.md states the badge size as "A badge is a <w>x<h> box with the badge as its <n>px label"');
  return { width: Number(m[1]), height: Number(m[2]), fontSize: Number(m[3]) };
})();

// On the top-right corner of the box it marks, its bottom edge on the box's
// top edge, as the guide places it.
const badgeOn = (target, id, text, extra = {}) => ({
  id, type: 'rectangle', x: target.x + target.width - BADGE.width, y: target.y - BADGE.height,
  width: BADGE.width, height: BADGE.height, text, fontSize: BADGE.fontSize,
  strokeWidth: 1, fillStyle: 'solid', roughness: 1, ...extra
});

async function aBadgeAsTheGuideSaysReportsNothing() {
  const words = ['AGENT', 'RISK', 'DEFECT'];
  const grouped = words.map((_, i) => box(`g${i}`, 40 + i * 320, 100, { text: 'Order API', groupIds: [`gg${i}`] }));
  const res = await create([
    ...grouped,
    ...grouped.map((b, i) => badgeOn(b, `${b.id}-badge`, words[i], { groupIds: [`gg${i}`] }))
  ]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  // The trial's agents drew the badge flush on the box without a group.
  const loose = words.map((_, i) => box(`u${i}`, 40 + i * 320, 400, { text: 'Order API' }));
  const res2 = await create([...loose, ...loose.map((b, i) => badgeOn(b, `${b.id}-badge`, words[i]))]);
  assert.equal(res2.status, 200, JSON.stringify(res2.json));
  const got = { grouped: res.json.layoutProblems, loose: res2.json.layoutProblems };
  assert.deepEqual(got, { grouped: [], loose: [] }, `${BADGE.width}x${BADGE.height} badges, ${BADGE.fontSize}px label: ${JSON.stringify(got)}`);
}

async function aChangeBadgeReportsItsOwner() {
  const { json, status } = await create([
    frame('small', 0, 0, 420, 220),
    box('orders', 40, 50, { frameId: 'small', change: 'NEW' })
  ]);
  assert.equal(status, 200);
  assert.deepEqual(json.layoutProblems, []);
  const tight = await syncScene([
    frame('small', 0, 0, 420, 220),
    box('orders', 40, 5, { frameId: 'small', customData: { archdraw: { change: 'NEW' } } })
  ]);
  assert.equal(tight.status, 200);
  assert.deepEqual(findLayoutProblems(await all()), [{ kind: 'change_badge_overlap', id: 'orders' }]);
}

async function changeBadgesAvoidContentWithinADomain() {
  const result = await create([
    box('domain', 0, 0, { width: 800, height: 600 }),
    box('api', 160, 230, { change: 'NEW' }),
    box('from', 380, 210, { width: 80, height: 80 }), box('to', 640, 470, { width: 80, height: 80 }),
    { type: 'arrow', id: 'diag', x: 420, y: 250, startElementId: 'from', endElementId: 'to',
      text: '주문 승인', change: [{ name: '주문 승인', kind: 'NEW' }] }
  ]);
  assert.deepEqual(result.json.layoutProblems, []);
  const badge = async id => (await all()).find(el => el.type === 'rectangle' && el.customData?.archdraw?.annotationOf === id);
  assert.equal((await badge('api')).y, 200);
  const diagonal = await badge('diag');
  assert.ok(diagonal.y + diagonal.height < diagonal.x - 170);
  await create([{ type: 'arrow', id: 'cross', x: 80, y: 215, points: [[0, 0], [300, 0]] }]);
  assert.ok((await badge('api')).y + 30 < 215);
  await create([{ type: 'text', x: 160, y: 185, text: '계약 정보', id: 'note', fontSize: 14 }]);
  assert.ok((await badge('api')).y + 30 < 185);
  const blocked = await create([box('cover', 160, 30, { height: 190 })]);
  assert.ok(blocked.json.layoutProblems.some(p => p.kind === 'change_badge_overlap' && p.id === 'api'));
  const other = await create([box('different', 900, 440)]);
  assert.deepEqual(other.json.layoutProblems, []);
}

async function riskStaysWithItsBadge() {
  const risk = '기존 카드 값은 복구할 수 없습니다';
  const read = async () => {
    const marks = (await all()).filter(e => e.customData?.archdraw?.annotationOf === 'cards');
    const badge = marks.find(e => e.backgroundColor === '#fff3bf');
    const note = marks.find(e => e.text === risk);
    assert.ok(badge && note, 'show both the risk badge and the full sentence');
    assert.equal(marks.filter(e => e.text === 'RISK').length, 1);
    assert.equal(marks.filter(e => e.text === 'CHANGED').length, 1);
    assert.ok(marks.every(e => e.locked && e.frameId === 'pay'));
    return { badge, note };
  };
  const first = await create([
    frame('pay', 0, 0, 1000, 500),
    box('cards', 300, 200, { part: 'cylinder', frameId: 'pay', change: 'CHANGED', risk }),
    frame('other', 500, 120, 400, 300),
    box('elsewhere', 550, 160, { frameId: 'other' })
  ]);
  assert.equal(first.status, 200, JSON.stringify(first.json));
  const { badge, note } = await read();
  assert.equal(badge.x + badge.width, 500);
  assert.ok(note.x >= 500, 'another drawing does not take the space on the right');
  const across = await create([{
    id: 'refund', type: 'arrow', x: 515, y: 199, points: [[0, 0], [300, 0]], frameId: 'pay',
    text: '환불 승인\nPOST /refunds', fontSize: 14
  }]);
  assert.deepEqual(across.json.layoutProblems, []);
  const above = await read();
  assert.ok(above.note.y + above.note.height <= above.badge.y, 'avoid the neighbouring arrow label');
  assert.ok(above.note.x + above.note.width <= 1000);
  const restored = await syncScene(await all());
  assert.deepEqual(restored.json.layoutProblems, []);
  const again = await read();
  assert.deepEqual([again.note.x, again.note.y], [above.note.x, above.note.y]);
}

async function riskUsesTheFinalFrameAndAvoidsDomainLabels() {
  const { json } = await create([
    { type: 'frame', id: 'auto', name: '결제', x: 0, y: 0 },
    box('automatic', 1500, 200, { frameId: 'auto', change: 'CHANGED', risk: '기존 결제 정보는 복구할 수 없습니다' }),
    frame('small', 0, 0, 150, 400),
    box('narrow', 10, 36, { frameId: 'small', width: 120, risk: '삭제 불가' }),
    frame('large', 400, 0, 1000, 600),
    box('domain', 430, 40, { frameId: 'large', width: 780, height: 360, text: '결제 도메인' }),
    box('db', 555, 235, { frameId: 'large', risk: '기존 카드 값은 복구할 수 없습니다' })
  ]);
  assert.deepEqual(json.layoutProblems, []);
  const els = await all();
  const auto = els.find(e => e.id === 'auto');
  const summary = els.find(e => e.text === '기존 결제 정보는 복구할 수 없습니다');
  assert.ok(summary.x >= 1700 && summary.x + summary.width <= auto.x + auto.width);
  const short = els.find(e => e.text === '삭제 불가');
  assert.ok(short.x >= 130 && short.x + short.width <= els.find(e => e.id === 'small').width);
  const long = els.find(e => e.text === '기존 카드 값은 복구할 수 없습니다');
  assert.ok(long.y + long.height <= 205, 'the sentence leaves the domain name visible');
}

// Evaluation 3: centred on its badge, one sentence hung off the left of its box
// and the other touched the right edge of the drawing.
async function aRiskAboveItsBadgeLinesUpWithItsBox() {
  const member = '카드 열 5개를 지워 기존 카드 값은 되돌릴 수 없습니다';
  const order = '기존 카드 값은 지워져 되돌릴 수 없습니다';
  const { json } = await create([
    frame('f', 0, 0, 1000, 500),
    box('member', 80, 150, { frameId: 'f', risk: member }),
    box('order', 760, 300, { frameId: 'f', risk: order }),
    { id: 'beside', type: 'text', frameId: 'f', x: 300, y: 125, text: 'REMOVED', fontSize: 14 }
  ]);
  assert.deepEqual(json.layoutProblems, []);
  const els = await all();
  const wide = els.find(e => e.text === member);
  assert.ok(wide.width > 200 && wide.y + wide.height <= 120, 'the sentence is above the badge');
  assert.equal(wide.x, 80, 'a sentence wider than its box starts at the left edge of the box');
  const last = els.find(e => e.text === order);
  assert.ok(last.x + last.width <= 960, 'the sentence keeps the margin of the drawing');
  assert.ok(last.x <= 760 && last.x + last.width >= 960 - 1);
}

async function movingOneRiskCanBlockAnother() {
  const initial = await create([
    frame('f', 68, 335, 830, 480),
    box('cards', 300, 400, { frameId: 'f', risk: '기존 카드 값은 복구할 수 없습니다' }),
    box('accounts', 150, 368, { frameId: 'f', width: 120, risk: '기존 계좌 값은 복구할 수 없습니다' })
  ]);
  assert.deepEqual(initial.json.layoutProblems, []);
  const added = await create([{ id: 'memo', type: 'text', frameId: 'f', x: 580, y: 372, text: '문서 변경', fontSize: 14 }]);
  assert.deepEqual(added.json.layoutProblems, [{ kind: 'risk_badge_overlap', id: 'accounts' }]);
  assert.deepEqual((await create([box('unrelated', 600, 570, { frameId: 'f' })])).json.layoutProblems, []);
}

async function freeingSpaceCanMoveARiskIntoAnother() {
  const initial = await create([
    frame('f', 68, 300, 780, 480),
    box('cards', 300, 400, { frameId: 'f', risk: '기존 카드 값은 복구할 수 없습니다' }),
    box('accounts', 565, 430, { frameId: 'f', width: 120, risk: '기존 계좌 값은 복구할 수 없습니다' }),
    { id: 'memo', type: 'text', frameId: 'f', x: 520, y: 372, text: '확인', fontSize: 14 }
  ]);
  assert.deepEqual(initial.json.layoutProblems, []);
  const moved = await update('memo', { y: 530 });
  assert.deepEqual(moved.json.layoutProblems, [{ kind: 'risk_badge_overlap', id: 'accounts' }]);
  assert.deepEqual((await update('memo', { y: 550 })).json.layoutProblems, []);
  assert.deepEqual((await update('memo', { y: 372 })).json.layoutProblems, []);
  const removed = await api('POST', '/api/elements/apply', { delete: ['memo'] });
  assert.deepEqual(removed.json.layoutProblems, moved.json.layoutProblems);
}

async function movingOnlyTheSentenceLeavesOldBoxProblemsAlone() {
  const original = await create([
    box('store', 200, 200, { risk: '복구할 수 없습니다', height: 80 }),
    box('overlap', 130, 210, { width: 90 })
  ]);
  assert.deepEqual(original.json.layoutProblems, [{ kind: 'overlap', ids: ['overlap', 'store'] }]);
  const added = await create([{ id: 'memo', type: 'text', text: '새로운 메모', x: 420, y: 178 }]);
  assert.deepEqual(added.json.layoutProblems, []);
}

async function riskReportsCrowdingWithoutHidingTheReason() {
  const risk = '이전 값을 복원할 수 없습니다';
  const result = await create([
    frame('tight', 0, 0, 300, 300),
    box('store', 40, 32, { frameId: 'tight', change: 'NEW', risk })
  ]);
  const warning = { kind: 'risk_badge_overlap', id: 'store' };
  assert.deepEqual(result.json.layoutProblems, [warning]);
  const elements = await all();
  assert.equal(elements.filter(e => e.text === risk).length, 1);
  assert.equal(elements.filter(e => e.text === 'RISK').length, 1);
  assert.deepEqual(findLayoutProblems(elements), [warning]);
  assert.deepEqual((await syncScene(elements)).json.layoutProblems, [warning]);
  assert.deepEqual((await update('store', { y: 150 })).json.layoutProblems, []);
  const note = (await all()).find(e => e.text === risk);
  assert.ok(note.x >= 0 && note.x + note.width <= 300 && note.y >= 0);
}

async function onlyVisibleBadgesContributeToTheLegend() {
  await create([
    frame('f', 0, 0, 800, 500),
    { id: 'calls', type: 'arrow', frameId: 'f', x: 100, y: 200, points: [[0, 0], [420, 0]],
      text: '주문 생성 · 주문 취소', change: [{ name: '주문 취소', kind: 'NEW' }] }
  ]);
  const original = await all();
  const legend = els => els.filter(e => e.type === 'text' && e.customData?.archdraw?.legendOf === 'f').map(e => e.text);
  assert.deepEqual(legend(original), ['added']);
  const edited = original.map(e => e.id === 'calls' ? { ...e, label: { text: '주문 생성' } } : e);
  const { json } = await syncScene(edited);
  assert.deepEqual(json.layoutProblems, [{ kind: 'change_badge_overlap', id: 'calls' }]);
  assert.deepEqual(legend(await all()), []);
}

async function changeBadgesLeaveBothArrowheadWingsVisible() {
  const { json } = await create([
    box('payments', 520, 580, { change: 'CHANGED' }),
    { id: 'incoming', type: 'arrow', x: 380, y: 548, points: [[0, 0], [210, 0]], endArrowhead: 'arrow' },
    box('accounts', 520, 300, { change: 'NEW' }),
    { id: 'outgoing', type: 'arrow', x: 570, y: 285, points: [[0, 0], [-190, 0]], startArrowhead: 'arrow' }
  ]);
  assert.deepEqual(json.layoutProblems, []);
  const els = await all();
  for (const [id, y] of [['payments', 548], ['accounts', 285]]) {
    const badge = els.find(el => el.type === 'rectangle' && el.customData?.archdraw?.annotationOf === id);
    assert.ok(badge.y + badge.height < y - 9, id);
  }
}

// Evaluation 3: a REMOVED badge that kept off its own steep arrow ended on the
// store above it, which then read as removed.
async function aChangeBadgeOnASteepArrowStaysAtItsLabel() {
  const label = '카드 종류 참조 (FK)\n⑤ cardtypes';
  const change = [{ name: '카드 종류 참조 (FK)', kind: 'REMOVED' }];
  for (const [name, x, y] of [['straight down', 40, 420], ['steep', -100, 530], ['short', 40, 300]]) {
    await clear();
    const { json } = await create([
      box('methods', 40, 160), box('types', x, y),
      { type: 'arrow', id: 'fk', x: 0, y: 0, startElementId: 'methods', endElementId: 'types', text: label, change }
    ]);
    const els = await all();
    const arrow = els.find(el => el.id === 'fk');
    const badge = els.find(el => el.type === 'rectangle' && el.customData?.archdraw?.annotationOf === 'fk');
    const middle = arrow.y + arrow.points.at(-1)[1] / 2;
    const above = middle - (badge.y + badge.height);
    assert.ok(above > 0 && above < 40, `${name}: the badge is ${above.toFixed(0)}px above the middle of its arrow`);
    if (name !== 'short') assert.deepEqual(json.layoutProblems, [], name);
  }
}

async function badgeIdsNeverOverwriteDrawingContent() {
  const saved = ['api~change~0', 'api~change~0~~text'];
  await create([box('api', 20, 100), ...saved.map((id, i) => box(id, 400, 100 + 150*i))]);
  assert.equal((await update('api', { change: 'NEW' })).status, 200);
  assert.equal((await all()).filter(e => e.customData?.archdraw?.annotationOf === 'api').length, 2);
  await update('api', { change: null });
  for (const id of saved) assert.equal((await get(id)).x, 400);
}

async function aBadgeWithTooLongALabelStillOverflows() {
  const target = box('t', 40, 100, { text: 'Order API', groupIds: ['tg'] });
  const res = await create([target, badgeOn(target, 't-badge', 'RISK · payment adapter', { groupIds: ['tg'] })]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.deepEqual(res.json.layoutProblems, [{ kind: 'label_overflow', id: 't-badge' }]);
}

// The form a browser sync stores: the box has no `label`, its label is a bound
// text with a measured size, and the box already has the height the tab gave it.
async function syncedFormIsReadOnce() {
  const long = 'Payment gateway adapter for card and bank transfers';
  await syncScene([
    frame('sf', 0, 0, 600, 400),
    { ...box('c', 40, 40, { frameId: 'sf', height: 75 }), boundElements: [{ id: 'c-text', type: 'text' }] },
    { id: 'c-text', type: 'text', x: 46.5, y: 45.1, width: 187, height: 64.8, text: 'Payment gateway adapter\nfor card and bank\ntransfers', originalText: long,
      containerId: 'c', frameId: 'sf', fontSize: 16, fontFamily: 6, lineHeight: 1.35, textAlign: 'center', verticalAlign: 'middle' },
    { ...box('n', 40, 135, { frameId: 'sf' }), boundElements: [{ id: 'n-text', type: 'text' }] },
    { id: 'n-text', type: 'text', x: 113, y: 154.2, width: 54, height: 21.6, text: 'Ledger', originalText: 'Ledger',
      containerId: 'n', frameId: 'sf', fontSize: 16, fontFamily: 6, lineHeight: 1.35, textAlign: 'center', verticalAlign: 'middle' }
  ]);
  assert.deepEqual(findLayoutProblems(await all()), [], 'a clean synced drawing has no problem');
  assert.deepEqual((await update('n', { strokeColor: '#1971c2' })).json.layoutProblems, []);

  const close = await update('n', { y: 80 });
  assert.deepEqual(close.json.layoutProblems, [
    { kind: 'overlap', ids: ['c', 'n'] },
    { kind: 'text_overlap', textId: 'c', otherId: 'n' }
  ], 'the grown box overlaps; each label counts once');

  // The stored label keeps its old position after a server move; the box
  // places it.
  const away = await update('c', { x: 360 });
  assert.deepEqual(away.json.layoutProblems, []);
}

// ---- one write against the full check ----

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LABELS = ['API', 'Order Notification Service', '주문 알림 서비스', 'Payment gateway adapter for card and bank transfers',
  'OrderEventPublisherServiceImpl', '결제 승인 결과를 주문 서비스에 다시 알려 주는 비동기 알림 처리기', 'POST /v1/payments/authorize'];

// A random scene with every feature a rule reads: label growth, both stored
// label forms, groups, boundaries, curved and elbow arrows, unbound ends.
function randomScene(seed) {
  const rnd = mulberry32(seed);
  const pick = list => list[Math.floor(rnd() * list.length)];
  const els = [];
  const frames = ['f1', 'f2'];
  els.push(frame('f1', 0, 0, 900, 700), frame('f2', 1000, 0, 900, 700));
  const shapes = [];
  for (let i = 0; i < 18; i++) {
    const frameId = pick([...frames, null]);
    const ox = frameId === 'f2' ? 1000 : frameId === 'f1' ? 0 : 2000;
    const type = pick(['rectangle', 'rectangle', 'ellipse', 'diamond']);
    const big = rnd() < 0.15;
    const el = {
      id: `s${i}`, type, x: ox + Math.round(rnd() * 700), y: Math.round(rnd() * 600),
      width: big ? 300 : pick([120, 200, 200]), height: big ? 220 : pick([40, 60, 60]), frameId,
      ...(rnd() < 0.3 ? { groupIds: [pick(['g1', 'g2'])] } : {})
    };
    els.push(el);
    shapes.push(el);
    if (rnd() < 0.7) {
      const text = pick(LABELS);
      if (rnd() < 0.5) el.label = { text, fontFamily: 6, fontSize: 16 };
      else {
        el.boundElements = [{ id: `${el.id}-t`, type: 'text' }];
        els.push({ id: `${el.id}-t`, type: 'text', x: el.x, y: el.y, width: 100, height: 22, text, originalText: text, containerId: el.id, fontSize: 16, fontFamily: 6, frameId });
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const frameId = pick([...frames, null]);
    const ox = frameId === 'f2' ? 1000 : frameId === 'f1' ? 0 : 2000;
    const sized = rnd() < 0.5;
    els.push({ id: `t${i}`, type: 'text', x: ox + Math.round(rnd() * 700), y: Math.round(rnd() * 650), text: pick(LABELS), fontSize: 16, fontFamily: pick([6, 8]), frameId,
      ...(sized ? { width: 150, height: 22 } : {}) });
  }
  for (let i = 0; i < 10; i++) {
    const frameId = pick([...frames, null]);
    const ox = frameId === 'f2' ? 1000 : frameId === 'f1' ? 0 : 2000;
    const inFrame = shapes.filter(s => s.frameId === frameId);
    const x = ox + Math.round(rnd() * 700), y = Math.round(rnd() * 650);
    const n = pick([2, 2, 3, 4]);
    const points = [[0, 0]];
    for (let k = 1; k < n; k++) points.push([Math.round(rnd() * 400 - 100), Math.round(rnd() * 300 - 100)]);
    const arrow = { id: `r${i}`, type: 'arrow', x, y, points, frameId, groupIds: rnd() < 0.2 ? ['g1'] : [] };
    const style = rnd();
    if (style < 0.25) arrow.roundness = { type: 2 };
    else if (style < 0.45) arrow.elbowed = true;
    if (inFrame.length > 1 && rnd() < 0.4) {
      arrow.start = { id: pick(inFrame).id };
      if (rnd() < 0.5) arrow.end = { id: pick(inFrame).id };
    }
    if (rnd() < 0.5) {
      const text = pick(LABELS);
      if (rnd() < 0.5) arrow.label = { text, fontSize: 14 };
      else {
        arrow.boundElements = [{ id: `${arrow.id}-t`, type: 'text' }];
        els.push({ id: `${arrow.id}-t`, type: 'text', x, y, width: 80, height: 20, text, originalText: text, containerId: arrow.id, fontSize: 14, fontFamily: 6, frameId });
      }
    }
    els.push(arrow);
  }
  // Degenerate arrows, drawn last so the scene above stays as it was.
  const x = 2000 + Math.round(rnd() * 700), y = Math.round(rnd() * 650);
  els.push(
    { id: 'z0', type: 'arrow', x, y, points: [[0, 0], [0, 0]], label: { text: pick(LABELS), fontSize: 14 } },
    { id: 'z1', type: 'arrow', x, y, points: [[0, 0]], label: { text: pick(LABELS), fontSize: 14 } },
    { id: 'z2', type: 'arrow', x, y, points: [[0, 0], [60, 0]], label: { text: '   ', fontSize: 14 } }
  );
  return els;
}

function assertScopeMatchesFullCheck(elements, writtenSets, label) {
  const store = new Map(elements.map(el => [el.id, el]));
  const full = findLayoutProblems(elements);
  for (const written of writtenSets) {
    const owners = new Set(written.map(id => {
      const el = store.get(id);
      return el?.containerId && store.has(el.containerId) ? el.containerId : id;
    }));
    const expected = full.filter(p => layoutProblemIds(p).some(id => owners.has(id)));
    assert.deepEqual(layoutProblemsFor(written, store), expected, `${label}: written ${written.join(',')}`);
  }
  return full.length;
}

async function oneWriteMatchesTheFullCheck() {
  let sets = 0, problems = 0;
  for (const [label, elements] of [['33-case store', boxStore], ['arrow store', arrowStore]]) {
    const ids = elements.map(el => el.id);
    const rnd = mulberry32(7);
    const writtenSets = [...ids.map(id => [id]), ...Array.from({ length: 60 }, () => ids.filter(() => rnd() < 0.05))];
    problems += assertScopeMatchesFullCheck(elements, writtenSets, label);
    sets += writtenSets.length;
  }
  for (let seed = 1; seed <= 40; seed++) {
    const elements = randomScene(seed);
    const ids = elements.map(el => el.id);
    const rnd = mulberry32(seed * 31);
    const writtenSets = [...ids.map(id => [id]), ...Array.from({ length: 20 }, () => ids.filter(() => rnd() < 0.1))];
    problems += assertScopeMatchesFullCheck(elements, writtenSets, `random scene ${seed}`);
    sets += writtenSets.length;
  }
  assert.ok(problems > 200, `the scenes must carry problems to compare (${problems})`);
  console.log(`  ${sets} written sets, ${problems} problems in the full checks`);
}

// A long arrow label wraps into many lines and reaches a box far above the
// arrow; a write to the box still finds it. The 148 px label leaves 21 px of
// the 200 px line on each side, less than the arrowhead.
function writeReachesAWrappedArrowLabel() {
  const text = LABELS[5].repeat(2);
  const elements = [box('a', 0, 200), { id: 'r', type: 'arrow', x: 0, y: 300, points: [[0, 0], [200, 0]], label: { text, fontSize: 14 } }];
  assert.deepEqual(findLayoutProblems(elements), [
    { kind: 'arrow_label_overlap', arrowId: 'r', otherId: 'a' },
    { kind: 'arrow_label_hides_line', arrowId: 'r' }
  ]);
  assertScopeMatchesFullCheck(elements, [['a'], ['r']], 'wrapped arrow label');
}

// The cell spacing the guide gave before (320 x 180) leaves a two-line label
// a few px of line on each side; the new spacing (440 x 260) leaves room.
async function aLabelThatHidesItsArrowIsReported() {
  const label = '1. 환불 요청\nPOST /refunds';
  const arrow = (id, start, end, text) => ({ id, type: 'arrow', x: 0, y: 0, startElementId: start, endElementId: end, text });
  const old = await create([box('a', 40, 160), box('b', 360, 160), arrow('r', 'a', 'b', label)]);
  assert.equal(old.status, 200, JSON.stringify(old.json));
  assert.deepEqual(old.json.layoutProblems, [{ kind: 'arrow_label_hides_line', arrowId: 'r' }]);

  const apart = await update('b', { x: 480 });
  assert.deepEqual(apart.json.layoutProblems, [], 'moving the box 240 px away lengthens the arrow the server reroutes');
  const back = await update('b', { x: 360 });
  assert.deepEqual(back.json.layoutProblems, [{ kind: 'arrow_label_hides_line', arrowId: 'r' }], 'the rerouted arrow counts as written');

  const wide = await create([box('c', 40, 600), box('d', 480, 600), arrow('w', 'c', 'd', label)]);
  assert.deepEqual(wide.json.layoutProblems, [], 'a 240 px gap on one row');
  const column = await create([box('e', 920, 160), box('f', 920, 380), arrow('v', 'e', 'f', '수동 환불\nPOST /admin/refunds')]);
  assert.deepEqual(column.json.layoutProblems, [], 'a 160 px gap in one column');
}

// The cell formula's 260 px rows leave a three-line arrow label its line down
// a column whatever stands at the ends, at the size and `y` the guide gives
// each shape. The 220 px rows before did so only under a 200x60 box, above a
// shape that starts no higher than a box.
async function aColumnFitsAThreeLineLabel() {
  const SHAPES = {
    box: { type: 'rectangle', height: 60, dy: 0 },
    store: { type: 'rectangle', part: 'cylinder', height: 80, dy: -10 },
    person: { type: 'ellipse', height: 80, dy: -10 },
    diamond: { type: 'diamond', height: 100, dy: -20 },
    repoBox: { type: 'rectangle', height: 80, dy: 0 }
  };
  const kinds = Object.keys(SHAPES);
  const pairs = kinds.flatMap(top => kinds.map(bottom => [top, bottom]));
  const columns = pitch => pairs.flatMap(([top, bottom], i) => {
    const node = (id, kind, row) => {
      const { dy, ...shape } = SHAPES[kind];
      return { id, x: i * 440 + 40, y: row * pitch + 160 + dy, width: 200, ...shape };
    };
    return [node(`t${i}`, top, 0), node(`b${i}`, bottom, 1),
      { id: `r${i}`, type: 'arrow', x: 0, y: 0, startElementId: `t${i}`, endElementId: `b${i}`, text: '2. 결제 요청\n① POST /payments\n멱등 키로 한 번만' }];
  });
  const fits = await create(columns(260));
  assert.equal(fits.status, 200, JSON.stringify(fits.json).slice(0, 300));
  assert.deepEqual(fits.json.layoutProblems, [], 'every pair of shapes, 260 px rows');

  await clear();
  const before = await create(columns(220));
  const reported = before.json.layoutProblems.map(p => `${p.kind} ${p.arrowId}`).sort();
  const taller = pairs.flatMap(([top, bottom], i) => (top === 'box' && SHAPES[bottom].dy === 0 ? [] : [`arrow_label_hides_line r${i}`])).sort();
  assert.deepEqual(reported, taller, 'on 220 px rows a shape taller than a box takes the room');
}

// An asynchronous arrow that could not be confirmed carries four lines. Down
// a column they hide the line between two shapes taller than a box on the
// 260 px rows; the 60 px the guide adds to the lower row leaves the line
// between every pair, a queue part among them.
async function aColumnFitsAFourLineLabelSixtyLower() {
  const SHAPES = {
    box: { type: 'rectangle', height: 60, dy: 0 },
    queue: { type: 'rectangle', part: 'queue', height: 60, dy: 0 },
    store: { type: 'rectangle', part: 'cylinder', height: 80, dy: -10 },
    person: { type: 'ellipse', height: 80, dy: -10 },
    diamond: { type: 'diamond', height: 100, dy: -20 },
    repoBox: { type: 'rectangle', height: 80, dy: 0 }
  };
  const kinds = Object.keys(SHAPES);
  const pairs = kinds.flatMap(top => kinds.map(bottom => [top, bottom]));
  const columns = lower => pairs.flatMap(([top, bottom], i) => {
    const node = (id, kind, row) => {
      const { dy, ...shape } = SHAPES[kind];
      return { id, x: i * 440 + 40, y: row * (260 + lower) + 160 + dy, width: 200, ...shape };
    };
    return [node(`t${i}`, top, 0), node(`b${i}`, bottom, 1),
      { id: `r${i}`, type: 'arrow', x: 0, y: 0, startElementId: `t${i}`, endElementId: `b${i}`, strokeStyle: 'dashed', text: '환불 발행\nasync · idempotent\n② refunds\nunknown: 재시도 횟수' }];
  });
  const fits = await create(columns(60));
  assert.equal(fits.status, 200, JSON.stringify(fits.json).slice(0, 300));
  assert.deepEqual(fits.json.layoutProblems, [], 'every pair of shapes, the lower row 60 px down');

  await clear();
  const tight = await create(columns(0));
  const reported = tight.json.layoutProblems.map(p => `${p.kind} ${p.arrowId}`).sort();
  assert.ok(reported.length > 0 && reported.every(line => line.startsWith('arrow_label_hides_line ')),
    `on 260 px rows four lines hide the line between some shapes: ${reported.join(', ')}`);
  const tall = kind => SHAPES[kind].height > 60;
  for (const line of reported) {
    const [top, bottom] = pairs[Number(line.split(' r')[1])];
    assert.ok(tall(top) && tall(bottom), `only between two shapes taller than a box, got ${top} over ${bottom}`);
  }
}

// A contract's number and name stay on one line. A name of 39 letters is wider
// than an arrow one cell long shows; two columns apart in one row, with the
// cell between left empty, the same label leaves its line on both sides.
async function aLongContractNameFitsTwoColumnsApart() {
  const label = '정산 완료 발행\nasync · at-least-once\n⑥ payments.refund.settlement.completed.v2';
  const arrow = (id, start, end) => ({ id, type: 'arrow', x: 0, y: 0, startElementId: start, endElementId: end, strokeStyle: 'dashed', text: label });
  const near = await create([box('a', 40, 160), box('b', 480, 160), arrow('r', 'a', 'b')]);
  assert.deepEqual(near.json.layoutProblems, [{ kind: 'arrow_label_hides_line', arrowId: 'r' }], 'one cell apart');
  await clear();
  const far = await create([box('c', 40, 160), box('d', 920, 160), arrow('w', 'c', 'd')]);
  assert.deepEqual(far.json.layoutProblems, [], 'two columns apart');
}

// The visible line is measured along the path, not between the ends. Both
// arrows end on the label's row 150 px apart, which leaves 24 px of that row
// on each side of the label; the zigzag runs about 200 px to reach it.
function theLineIsMeasuredAlongThePath() {
  const label = { text: 'POST /refunds', fontSize: 14 };
  const straight = { id: 's', type: 'arrow', x: 0, y: 0, points: [[-45, 0], [105, 0]], label };
  const zigzag = { id: 'z', type: 'arrow', x: 0, y: 400, points: [[-45, 0], [-45, -100], [30, 0], [105, -100], [105, 0]], label };
  assert.deepEqual(findLayoutProblems([straight, zigzag]), [{ kind: 'arrow_label_hides_line', arrowId: 's' }]);
}

// Inputs the random scenes rarely hold.
function degenerateArrowsAreRead() {
  const at = (id, points, extra = {}) => ({ id, type: 'arrow', x: 0, y: 0, points, ...extra });
  const label = text => ({ label: { text, fontSize: 14 } });
  assert.deepEqual(findLayoutProblems([at('z', [[0, 0], [0, 0]], label('API'))]), [{ kind: 'arrow_label_hides_line', arrowId: 'z' }],
    'a zero-length arrow shows no line');
  assert.deepEqual(findLayoutProblems([at('o', [[0, 0]], label('API'))]), [], 'one point draws nothing to check');
  assert.deepEqual(findLayoutProblems([at('s', [[0, 0], [400, 0]], label('   '))]), [], 'a label of spaces on a long arrow');
  assert.deepEqual(findLayoutProblems([at('n', [[0, 0], [20, 0]])]), [], 'an arrow without a label');
  assert.deepEqual(findLayoutProblems([at('e', [[0, 0], [300, 150]], { elbowed: true, ...label('결제 요청 · POST /payments') })]),
    [{ kind: 'arrow_unchecked', arrowId: 'e' }], 'a rerouted elbow arrow stays unchecked');
}

// ---- elements the check cannot read ----

// REST stores any `points` and a browser sync stores any field. A write is
// stored and sent to the tabs before the check runs, so its answer is 200.
async function unreadableElementsDoNotFailWrites() {
  const broken = await api('POST', '/api/elements', { id: 'bad', type: 'arrow', x: 0, y: 0, points: [null, [100, 0]] });
  assert.equal(broken.status, 200, JSON.stringify(broken.json));
  for (const [what, res] of [
    ['create', await api('POST', '/api/elements', prepareElement(box('a', 10, 10)))],
    ['update', await update('a', { x: 20 })],
    ['batch', await create([box('b', 400, 10)])]
  ]) {
    assert.equal(res.status, 200, `${what} next to a line with a null point: ${JSON.stringify(res.json)}`);
    assert.ok(Array.isArray(res.json.layoutProblems));
  }
  await clear();
  await syncScene([{ id: 't', type: 'text', x: 0, y: 0, text: 'hello', fontSize: 16, fontFamily: null }]);
  const afterSync = await create([box('c', 10, 10)]);
  assert.equal(afterSync.status, 200, `batch next to a synced text with fontFamily null: ${JSON.stringify(afterSync.json)}`);
}

// ---- CLI apply ----

// One CLI session for these cases, started on first use and ended at exit.
let cliSession = null;
const cliProject = join(sandbox, 'project');
const cliEnv = { ...process.env, HOME: sandbox, LOG_LEVEL: 'error' };
delete cliEnv.PORT;
const cli = (args, stdin) => JSON.parse(execFileSync(process.execPath, [join(dist, 'bin.js'), ...args], {
  cwd: cliProject, env: cliEnv, input: stdin, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe']
}));

async function cliCanvas() {
  if (!cliSession) {
    fs.mkdirSync(join(cliProject, '.git'), { recursive: true });
    const started = cli(['session', 'start', '--project', cliProject]);
    cliSession = { key: started.session, url: started.url };
  }
  const { key, url } = cliSession;
  await apiAt(url, 'DELETE', '/api/elements/clear');
  return {
    apply: patch => cli(['apply', '--session', key], JSON.stringify(patch)),
    rest: (method, route, body) => apiAt(url, method, route, body),
    problems: async () => findLayoutProblems((await apiAt(url, 'GET', '/api/elements')).json.elements)
  };
}

// A later write in the patch can clear, move or cause a problem an earlier
// write reported. apply reports the problems of what it wrote as the canvas
// stands after the whole patch. On these canvases that is every problem.
async function applyReportsTheCanvasAfterThePatch() {
  const canvas = await cliCanvas();
  const rerouted = canvas.apply({
    create: [box('a', 0, 0, { text: 'A' }), box('m', 260, 0, { text: 'M' }), box('b', 520, 0, { text: 'B' }),
      { id: 'r', type: 'arrow', x: 0, y: 0, startElementId: 'a', endElementId: 'b' }],
    update: [{ id: 'a', y: 200 }, { id: 'b', y: 200 }]
  });
  assert.deepEqual(rerouted.layoutProblems, await canvas.problems(), 'later updates reroute the arrow off m');

  await canvas.rest('DELETE', '/api/elements/clear');
  const frameDeleted = canvas.apply({
    create: [frame('f', 0, 0, 600, 300), box('x1', 40, 40, { frameId: 'f', text: 'X1' }), box('x2', 100, 60, { frameId: 'f', text: 'X2' })],
    delete: ['f']
  });
  assert.deepEqual(frameDeleted.layoutProblems, await canvas.problems(), 'deleting the frame deletes its overlapping members');

  await canvas.rest('DELETE', '/api/elements/clear');
  await canvas.rest('POST', '/api/elements/batch', { elements: [box('outer', 240, 0, { width: 220, height: 140 }), box('inner', 260, 80, { width: 80, height: 40 })].map(prepareElement) });
  const regionLost = canvas.apply({
    create: [box('s1', 0, 0, { width: 160, text: 'S' }), box('e1', 540, 0, { width: 160, text: 'E' }),
      { id: 'ar1', type: 'arrow', x: 0, y: 0, startElementId: 's1', endElementId: 'e1' }],
    delete: ['inner']
  });
  const expected = await canvas.problems();
  assert.ok(expected.length > 0, 'without inner, outer is a plain box the arrow crosses');
  assert.deepEqual(regionLost.layoutProblems, expected, 'deleting inner makes ar1 cross outer');

  await canvas.rest('DELETE', '/api/elements/clear');
  const long = 'A very long label that overflows when box shrinks to 80px wide';
  await canvas.rest('POST', '/api/elements/sync', { elements: [
    { ...box('c', 40, 40), boundElements: [{ id: 'c-t', type: 'text' }] },
    { id: 'c-t', type: 'text', x: 50, y: 50, width: 180, height: 22, text: long, originalText: long, containerId: 'c', fontSize: 16, fontFamily: 6 }
  ] });
  const shortened = canvas.apply({ update: [{ id: 'c', width: 80 }, { id: 'c-t', text: 'OK' }] });
  assert.deepEqual(shortened.layoutProblems, await canvas.problems(), 'shortening the synced label fixes the box');
}

// What the server moves for an update is written too: a moved box drags its
// arrow through a third box.
async function applyReportsArrowsTheServerMoved() {
  const canvas = await cliCanvas();
  await canvas.rest('POST', '/api/elements/batch', { elements: [box('a', 0, 0), box('m', 260, 200), box('b', 520, 0),
    { id: 'r', type: 'arrow', x: 0, y: 0, startElementId: 'a', endElementId: 'b' }].map(prepareElement) });
  assert.deepEqual(await canvas.problems(), []);
  const moved = canvas.apply({ update: [{ id: 'a', y: 400 }] });
  const expected = await canvas.problems();
  assert.ok(expected.some(p => p.kind === 'arrow_through_shape' && p.arrowId === 'r'), JSON.stringify(expected));
  assert.deepEqual(moved.layoutProblems, expected);
}

// apply keeps the rule of one write: problems among elements it did not write
// are the user's placement and are not repeated.
async function applyLeavesUntouchedProblems() {
  const canvas = await cliCanvas();
  await canvas.rest('POST', '/api/elements/batch', { elements: [box('u1', 0, 0), box('u2', 100, 20)].map(prepareElement) });
  const far = canvas.apply({ create: [box('n', 1000, 0)], update: [{ id: 'n', x: 1200 }] });
  assert.deepEqual(await canvas.problems(), [{ kind: 'overlap', ids: ['u1', 'u2'] }]);
  assert.deepEqual(far.layoutProblems, []);
}

async function applyNextToAnUnreadableElementSucceeds() {
  const canvas = await cliCanvas();
  await canvas.rest('POST', '/api/elements/sync', { elements: [{ id: 'bad', type: 'arrow', x: 0, y: 0, points: [null, [100, 0]] }] });
  const res = canvas.apply({ create: [box('a', 10, 10)], update: [{ id: 'a', x: 20 }] });
  assert.equal(res.created, 1);
  assert.ok(Array.isArray(res.layoutProblems));
}

function agentTextSaysWhatToDo() {
  assert.equal(describeLayoutProblems([]), '');
  const text = describeLayoutProblems([{ kind: 'overlap', ids: ['a', 'b'] }, { kind: 'arrow_unchecked', arrowId: 'r' }]);
  assert.match(text, /^Layout problems \(2\)\. Fix them, then check the canvas, before you show the drawing:\n- a and b overlap\n- arrow r was not checked/);
  assert.ok(text.endsWith('\n\n'));
  assert.match(describeLayoutProblems([{ kind: 'arrow_label_hides_line', arrowId: 'r' }]),
    /\n- the label of arrow r hides most of its line, .*move the boxes it joins apart to lengthen it, or shorten the label\n/);
}

const cases = [
  ['33-case fixture: all 20 problems found, at most 1 false', boxFixtureMeetsTheBar],
  ['38-case arrow fixture: 15 of 16 found, the other unchecked, none false', arrowFixtureMeetsTheBar],
  ['a batch reports its overlap; the fixing update reports none', batchReportsItsOverlap],
  ['problems among untouched elements are not repeated', untouchedProblemsAreNotRepeated],
  ['a copy (restore, import) reports nothing', copiesReportNothing],
  ['label growth and a member past the frame border are reported', labelGrowthAndFrameClipAreReported],
  ['a badge drawn as the guide says, on a 200x60 box, reports nothing', aBadgeAsTheGuideSaysReportsNothing],
  ['a change badge reports its owner when no space remains', aChangeBadgeReportsItsOwner],
  ['a risk sentence avoids arrow labels in its own drawing and survives sync', riskStaysWithItsBadge],
  ['a risk sentence respects the final frame size and domain labels', riskUsesTheFinalFrameAndAvoidsDomainLabels],
  ['a risk sentence above its badge lines up with its box', aRiskAboveItsBadgeLinesUpWithItsBox],
  ['a new obstacle can push a risk sentence into another one', movingOneRiskCanBlockAnother],
  ['moving or removing an obstacle reports risks that move into another one', freeingSpaceCanMoveARiskIntoAnother],
  ['moving only a risk sentence does not repeat an old overlap of the box', movingOnlyTheSentenceLeavesOldBoxProblemsAlone],
  ['a crowded frame reports the risk target and keeps its sentence', riskReportsCrowdingWithoutHidingTheReason],
  ['badges clear labels and lines inside a domain and report new obstacles', changeBadgesAvoidContentWithinADomain],
  ['a change badge on a steep arrow stays at its label', aChangeBadgeOnASteepArrowStaysAtItsLabel],
  ['placing and clearing badges preserves user elements with matching IDs', badgeIdsNeverOverwriteDrawingContent],
  ['the legend drops an operation the user removed in the tab', onlyVisibleBadgesContributeToTheLegend],
  ['change badges clear both wings of a nearby arrowhead', changeBadgesLeaveBothArrowheadWingsVisible],
  ['a badge-sized box whose label is too long still reports label_overflow', aBadgeWithTooLongALabelStillOverflows],
  ['the synced form is read once, with the grown box', syncedFormIsReadOnce],
  ['one write reports the full check filtered to what it touched', oneWriteMatchesTheFullCheck],
  ['a write reaches an arrow label that wraps onto it', writeReachesAWrappedArrowLabel],
  ['a label that hides its arrow is reported on the old spacing, not the new', aLabelThatHidesItsArrowIsReported],
  ['down a column, a three-line label fits between any two shapes', aColumnFitsAThreeLineLabel],
  ['down a column, a four-line label fits with the lower row 60 px down', aColumnFitsAFourLineLabelSixtyLower],
  ['a long contract name fits an arrow two columns long', aLongContractNameFitsTwoColumnsApart],
  ['the visible line is measured along the path', theLineIsMeasuredAlongThePath],
  ['zero-length, one-point and space-labelled arrows are read', degenerateArrowsAreRead],
  ['a write next to an element the check cannot read answers 200', unreadableElementsDoNotFailWrites],
  ['CLI apply reports the problems as the canvas stands after the patch', applyReportsTheCanvasAfterThePatch],
  ['CLI apply reports an arrow the server moved', applyReportsArrowsTheServerMoved],
  ['CLI apply does not repeat problems among elements it did not write', applyLeavesUntouchedProblems],
  ['CLI apply next to an element the check cannot read succeeds', applyNextToAnUnreadableElementSucceeds],
  ['the agent text names each problem and what to do', agentTextSaysWhatToDo]
];

const server = await startServer();
let failed = 0;
try {
  for (const [name, fn] of cases) {
    if (fn !== oneWriteMatchesTheFullCheck) await clear();
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      failed++;
      console.log(`not ok - ${name}\n  ${error.stack.split('\n').slice(0, 3).join('\n  ')}`);
    }
  }
} finally {
  server.kill();
  if (cliSession) {
    try { cli(['session', 'end', cliSession.key]); } catch { /* already gone */ }
  }
  fs.rmSync(sandbox, { recursive: true, force: true });
}
if (failed) {
  console.error(`${failed} layout check(s) failed`);
  process.exit(1);
}
console.log('layout checks passed');
