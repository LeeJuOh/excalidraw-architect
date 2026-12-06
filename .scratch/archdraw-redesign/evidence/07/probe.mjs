#!/usr/bin/env node
// Task 07 performance probe: one update_element write and one tab sync on the
// probe scene.
//
//   node probe.mjs <repo checkout with a built dist/> <update|sync> [timed]
//
// Boots that checkout's dist/server.js with a sandbox HOME and loads the probe
// scene (snapshot session31-q12-steps-v1, 2731 elements) through
// /api/elements/sync. Then it reads the store back and syncs that once more,
// so the store holds what a tab holds after one round trip: on a branch that
// adds legends, the legends are in it. Then it times one kind of request:
//   update  PUT /api/elements/:id, the request update_element sends. It moves
//           the first box of the largest frame, n_a, 10 px right and back.
//   sync    POST /api/elements/sync of the store as read back. Every second
//           sync moves that box 10 px, so half the syncs change a drawing.
// Request bodies are built before the clock starts. Prints one JSON line: the
// median, p90 and max of the timed requests.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const repo = path.resolve(process.argv[2] ?? '.');
const mode = process.argv[3] ?? 'update';
const timed = Number(process.argv[4] ?? 30);
const WARMUP = 10;
const SNAPSHOT = path.join(os.homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw');
const FRAME = 'n_a';

// PROBE_SCENE: load this scene file instead of the snapshot. PROBE_DUMP:
// write the store as read back, before the timed requests, to this file.
const snapshot = JSON.parse(fs.readFileSync(process.env.PROBE_SCENE || SNAPSHOT, 'utf8')).elements.filter(el => !el.isDeleted);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-probe07-')));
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

async function send(method, route, body) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body
  });
  const json = await response.json();
  if (!response.ok) throw new Error(`${method} ${route} ${response.status}: ${JSON.stringify(json).slice(0, 300)}`);
  return json;
}
const syncBody = elements => JSON.stringify({ elements, timestamp: new Date().toISOString() });

try {
  const deadline = Date.now() + 10000;
  for (;;) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* booting */ }
    if (Date.now() > deadline) throw new Error(`canvas server did not start: ${stderr}`);
    await sleep(100);
  }
  await send('POST', '/api/elements/sync', syncBody(snapshot));
  const stored = (await send('GET', '/api/elements')).elements;
  await send('POST', '/api/elements/sync', syncBody(stored));
  const scene = (await send('GET', '/api/elements')).elements;
  if (process.env.PROBE_DUMP) fs.writeFileSync(process.env.PROBE_DUMP, JSON.stringify({ elements: scene }));

  const box = scene.find(el => el.frameId === FRAME && el.type === 'rectangle');
  if (!box) throw new Error(`no rectangle in frame ${FRAME}`);

  let bodies;
  let route;
  let method;
  if (mode === 'update') {
    method = 'PUT';
    route = `/api/elements/${box.id}`;
    bodies = [box.x + 10, box.x].map(x => JSON.stringify({ x }));
  } else if (mode === 'sync') {
    method = 'POST';
    route = '/api/elements/sync';
    bodies = [10, 0].map(dx => syncBody(scene.map(el => (el.id === box.id ? { ...el, x: el.x + dx } : el))));
  } else {
    throw new Error(`unknown mode ${mode}`);
  }

  const samples = [];
  for (let i = 0; i < WARMUP + timed; i++) {
    const started = performance.now();
    await send(method, route, bodies[i % 2]);
    const ms = performance.now() - started;
    if (i >= WARMUP) samples.push(ms);
  }
  const count = (await send('GET', '/api/elements')).count;

  samples.sort((x, y) => x - y);
  const at = q => samples[Math.min(samples.length - 1, Math.floor(q * samples.length))];
  const round = v => Math.round(v * 100) / 100;
  console.log(JSON.stringify({
    repo: path.basename(repo),
    mode,
    storeElements: count,
    timed: samples.length,
    medianMs: round(at(0.5)),
    p90Ms: round(at(0.9)),
    maxMs: round(samples[samples.length - 1]),
    load1: round(os.loadavg()[0])
  }));
} finally {
  child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
