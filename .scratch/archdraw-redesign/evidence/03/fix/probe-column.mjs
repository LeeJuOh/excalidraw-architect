#!/usr/bin/env node
// Draw latency on a 2999-element drawing: 1500 boxes in one column with a
// labelled arrow between neighbours (the review's perf-column scene). Per run,
// a fresh server per side, alternating base and head: one non-copy batch of the
// whole drawing, then 11 strokeColor PUTs inside the column. Reports the batch
// time and the median PUT of each run, and fails on any non-200 answer or on
// sides that store different element counts.
//
//   node probe-column.mjs <base dist> <head dist> [runs=5]
//   ROW=1 lays the boxes out in a row; NOLABEL=1 drops the arrow labels.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const [,, BASE, HEAD, runsArg = '5'] = process.argv;
const RUNS = Number(runsArg);
const { prepareElement } = await import(path.join(HEAD, 'core', 'normalize.js'));

const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const median = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

async function start(dist) {
  const port = await freePort();
  const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-probe-')));
  const child = spawn(process.execPath, [path.join(dist, 'server.js')], {
    cwd: path.dirname(dist),
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox },
    stdio: ['ignore', 'ignore', 'ignore']
  });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`${base}/health`)).ok) break; } catch {} await sleep(100); }
  const api = async (method, route, body) => {
    const t0 = performance.now();
    const r = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const json = await r.json();
    const ms = performance.now() - t0;
    if (r.status !== 200) throw new Error(`${method} ${route}: ${r.status} ${JSON.stringify(json).slice(0, 200)}`);
    return { json, ms };
  };
  return { api, stop: () => { child.kill(); fs.rmSync(sandbox, { recursive: true, force: true }); } };
}

const N = 3000;
const box = (id, i) => ({ id, type: 'rectangle', x: process.env.ROW ? i * 320 : 0, y: process.env.ROW ? 0 : i * 120, width: 200, height: 60, text: `노드 ${id}\nservice · ${id}` });
const scene = [];
for (let i = 0; i < N / 2; i++) scene.push(box(`c${i}`, i));
for (let i = 1; i < N / 2; i++) scene.push({ id: `ca${i}`, type: 'arrow', x: 0, y: 0, startElementId: `c${i - 1}`, endElementId: `c${i}`, ...(process.env.NOLABEL ? {} : { text: 'next' }) });
const body = { elements: scene.map(prepareElement) };

const results = { base: { batch: [], put: [] }, head: { batch: [], put: [] } };
const stored = {};
for (let run = 0; run < RUNS; run++) {
  for (const [name, dist] of [['base', BASE], ['head', HEAD]]) {
    const s = await start(dist);
    try {
      const batch = await s.api('POST', '/api/elements/batch', body);
      results[name].batch.push(batch.ms);
      const puts = [];
      for (let k = 0; k < 11; k++) puts.push((await s.api('PUT', `/api/elements/c${100 + k * 37}`, { strokeColor: '#1971c2' })).ms);
      results[name].put.push(median(puts));
      stored[name] = (await s.api('GET', '/api/elements')).json.count;
    } finally { s.stop(); }
  }
}
if (stored.base !== stored.head) throw new Error(`stored counts differ: ${JSON.stringify(stored)}`);
const fmt = (a, d) => a.map(v => v.toFixed(d)).join(', ');
for (const name of ['base', 'head']) {
  const r = results[name];
  console.log(`[${name}] batch of ${scene.length}: runs ${fmt(r.batch, 1)} ms (median ${median(r.batch).toFixed(1)}, max ${Math.max(...r.batch).toFixed(1)}); ` +
    `PUT strokeColor per-run medians: ${fmt(r.put, 3)} ms (median ${median(r.put).toFixed(3)}, max ${Math.max(...r.put).toFixed(3)})`);
}
console.log(`stored ${stored.head} elements on both sides; every answer 200`);
