#!/usr/bin/env node
// PR 04 performance probe, the tab naming the moved box (userChangedIds): the time the canvas server takes to handle one tab
// sync of the probe scene.
//
//   node probe-sync.mjs <repo checkout with a built dist/> [timed syncs]
//
// Boots that checkout's dist/server.js with a sandbox HOME and loads the probe
// scene (snapshot session31-q12-steps-v1, 2731 elements) through
// /api/elements/sync. Then it times POST /api/elements/sync of the whole scene,
// the request a tab sends 1200 ms after the user's last edit. Every second sync
// moves one box of the largest frame, n_a, 10 px, so half the syncs change a
// drawing and half do not. The request body is built before the clock starts.
// Prints one JSON line: the median, p90 and max of the timed syncs.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const repo = path.resolve(process.argv[2] ?? '.');
const timed = Number(process.argv[3] ?? 30);
const WARMUP = 10;
const SNAPSHOT = path.join(os.homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw');
const FRAME = 'n_a';

const scene = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8')).elements.filter(el => !el.isDeleted);
const moved = scene.find(el => el.frameId === FRAME && el.type === 'rectangle');
if (!moved) throw new Error(`no rectangle in frame ${FRAME}`);
const bodies = [0, 10].map(dx => JSON.stringify({
  elements: scene.map(el => (el.id === moved.id ? { ...el, x: el.x + dx } : el)),
  timestamp: new Date().toISOString(),
  // As the real tab: the box the user moved, named in every sync that moves it.
  userChangedIds: dx ? [moved.id] : []
}));

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-probe04-')));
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

async function sync(body) {
  const response = await fetch(`${base}/api/elements/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body
  });
  const json = await response.json();
  if (!response.ok) throw new Error(`sync ${response.status}: ${JSON.stringify(json).slice(0, 300)}`);
  return json;
}

try {
  const deadline = Date.now() + 10000;
  for (;;) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* booting */ }
    if (Date.now() > deadline) throw new Error(`canvas server did not start: ${stderr}`);
    await sleep(100);
  }
  await sync(bodies[0]);

  const samples = [];
  let count = 0;
  for (let i = 0; i < WARMUP + timed; i++) {
    const started = performance.now();
    const result = await sync(bodies[(i + 1) % 2]);
    const ms = performance.now() - started;
    if (i >= WARMUP) samples.push(ms);
    count = result.count;
  }

  samples.sort((x, y) => x - y);
  const at = q => samples[Math.min(samples.length - 1, Math.floor(q * samples.length))];
  const round = v => Math.round(v * 100) / 100;
  console.log(JSON.stringify({
    repo: path.basename(repo),
    sceneElements: count,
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
