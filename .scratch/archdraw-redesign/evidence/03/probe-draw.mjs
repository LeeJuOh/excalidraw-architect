#!/usr/bin/env node
// PR 03 performance probe: the time of one draw response on the probe scene.
//
//   node probe-draw.mjs <repo checkout with a built dist/> [timed writes] [batch|update]
//
// Boots that checkout's dist/server.js with a sandbox HOME, loads the probe
// scene (snapshot session31-q12-steps-v1, 2731 elements) through
// /api/elements/sync, the way a tab that has synced leaves the store, and then
// times one kind of draw request inside the largest frame, n_a (168 members):
//   batch  (default) POST /api/elements/batch for a small drawing (two
//          labelled boxes and a bound arrow). Each write is deleted again (not
//          timed) so every write sees the same store.
//   update PUT /api/elements/:id that moves one labelled box 10 px right and
//          back, the request an agent sends to fix a layout.
// Prints one JSON line: the median, p90 and max of the timed writes.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

const repo = path.resolve(process.argv[2] ?? '.');
const timed = Number(process.argv[3] ?? 30);
const mode = process.argv[4] ?? 'batch';
const WARMUP = 10;
const SNAPSHOT = path.join(os.homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw');
const FRAME = 'n_a';

const { prepareElement } = await import(pathToFileURL(path.join(repo, 'dist/core/normalize.js')).href);
const scene = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8')).elements.filter(el => !el.isDeleted);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-probe03-')));
const port = 36000 + Math.floor(Math.random() * 2000);
const base = `http://127.0.0.1:${port}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const child = spawn(process.execPath, [path.join(repo, 'dist/server.js')], {
  cwd: repo,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox },
  stdio: ['ignore', 'ignore', 'pipe']
});
let stderr = '';
child.stderr.on('data', chunk => { stderr += chunk; });

async function api(method, route, body) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json = await response.json();
  if (!response.ok) throw new Error(`${method} ${route} ${response.status}: ${JSON.stringify(json).slice(0, 300)}`);
  return json;
}

function drawing(i) {
  const a = `probe${i}_a`;
  const b = `probe${i}_b`;
  return [
    { id: a, type: 'rectangle', x: 7040, y: 1240, width: 200, height: 60, frameId: FRAME, text: '주문 알림 서비스' },
    { id: b, type: 'rectangle', x: 7360, y: 1240, width: 200, height: 60, frameId: FRAME, text: 'Payment API' },
    { id: `probe${i}_r`, type: 'arrow', x: 0, y: 0, frameId: FRAME, startElementId: a, endElementId: b, text: 'POST /pay' }
  ].map(el => prepareElement(el));
}

try {
  const deadline = Date.now() + 10000;
  for (;;) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* booting */ }
    if (Date.now() > deadline) throw new Error(`canvas server did not start: ${stderr}`);
    await sleep(100);
  }
  await api('POST', '/api/elements/sync', { elements: scene, timestamp: new Date().toISOString() });
  const before = (await api('GET', '/api/elements')).count;

  const samples = [];
  let problems = null;
  if (mode === 'update') {
    const [box] = drawing('u');
    await api('POST', '/api/elements/batch', { elements: [box] });
    for (let i = 0; i < WARMUP + timed; i++) {
      const started = performance.now();
      const result = await api('PUT', `/api/elements/${box.id}`, { x: box.x + (i % 2 === 0 ? 10 : 0) });
      const ms = performance.now() - started;
      if (i >= WARMUP) samples.push(ms);
      problems ??= result.layoutProblems ?? 'absent';
    }
    await api('DELETE', `/api/elements/${box.id}`);
  } else {
    for (let i = 0; i < WARMUP + timed; i++) {
      const elements = drawing(i);
      const started = performance.now();
      const result = await api('POST', '/api/elements/batch', { elements });
      const ms = performance.now() - started;
      if (i >= WARMUP) samples.push(ms);
      problems ??= result.layoutProblems ?? 'absent';
      for (const el of result.elements) await api('DELETE', `/api/elements/${el.id}`);
    }
  }
  const after = (await api('GET', '/api/elements')).count;
  if (after !== before) throw new Error(`store drifted: ${before} -> ${after} elements`);

  samples.sort((x, y) => x - y);
  const at = q => samples[Math.min(samples.length - 1, Math.floor(q * samples.length))];
  const round = v => Math.round(v * 100) / 100;
  console.log(JSON.stringify({
    repo: path.basename(repo),
    mode,
    sceneElements: before,
    timed: samples.length,
    medianMs: round(at(0.5)),
    p90Ms: round(at(0.9)),
    maxMs: round(samples[samples.length - 1]),
    layoutProblems: Array.isArray(problems) ? problems.length : problems
  }));
} finally {
  child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
