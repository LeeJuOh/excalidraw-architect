#!/usr/bin/env node
// Layout problems in draw responses (PR 03). Drives a real `dist/server.js`
// canvas over HTTP, plus the pure layout-check module from `dist/core`. HOME
// points at a sandbox so the session record does not touch the user's
// canvases. No browser: the two fixtures carry answers checked in a real tab.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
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
const { prepareElement } = await import(pathToFileURL(join(dist, 'core', 'normalize.js')).href);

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

async function api(method, route, body) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}

const clear = () => api('DELETE', '/api/elements/clear');
const all = async () => (await api('GET', '/api/elements')).json.elements;
const create = (inputs, extra = {}) => api('POST', '/api/elements/batch', { elements: inputs.map(prepareElement), ...extra });
const syncScene = elements => api('POST', '/api/elements/sync', { elements });

const frame = (id, x, y, width, height) => ({ id, type: 'frame', name: id, x, y, width, height });

// ---- fixtures ----

const KIND = {
  overlap: 'overlap', label: 'label_overflow', frame: 'outside_frame', text: 'text_overlap',
  a: 'arrow_label_overlap', b: 'arrow_through_shape', b2: 'arrow_through_text'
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
  report('34-case arrow fixture', s);
  assert.equal(s.found.length, 13, `must find 13 of 14: missed ${[...s.missed, ...s.unchecked].join(', ')}`);
  assert.deepEqual(s.missed, [], 'the one not found is reported as arrow_unchecked');
  assert.equal(s.unchecked.length, 1);
  assert.deepEqual(s.falseFinds, [], 'no false finding');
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

function agentTextSaysWhatToDo() {
  assert.equal(describeLayoutProblems([]), '');
  const text = describeLayoutProblems([{ kind: 'overlap', ids: ['a', 'b'] }, { kind: 'arrow_unchecked', arrowId: 'r' }]);
  assert.match(text, /^Layout problems \(2\)\. Fix them, then check the canvas, before you show the drawing:\n- a and b overlap\n- arrow r was not checked/);
  assert.ok(text.endsWith('\n\n'));
}

const cases = [
  ['33-case fixture: all 20 problems found, at most 1 false', boxFixtureMeetsTheBar],
  ['34-case arrow fixture: 13 of 14 found, the other unchecked, none false', arrowFixtureMeetsTheBar],
  ['one write reports the full check filtered to what it touched', oneWriteMatchesTheFullCheck],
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
  fs.rmSync(sandbox, { recursive: true, force: true });
}
if (failed) {
  console.error(`${failed} layout check(s) failed`);
  process.exit(1);
}
console.log('layout checks passed');
