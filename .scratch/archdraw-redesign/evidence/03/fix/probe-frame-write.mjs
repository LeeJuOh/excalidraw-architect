#!/usr/bin/env node
// Write latency in frame n_a (168 members) of the probe scene
// session31-q12-steps-v1 (2731 elements): a frame rename and a box move, as
// repro 04 times them (15 warm-up, 30 timed, median), on fresh servers that
// alternate between the given builds for 5 runs each.
//   node probe-frame-write.mjs <label>=<dist> <label>=<dist> ...
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
const builds = process.argv.slice(2).map(a => a.split('='));
const SNAPSHOT = path.join(os.homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw');
const scene = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8')).elements.filter(el => !el.isDeleted);
const { prepareElement } = await import(path.join(builds.at(-1)[1], 'core', 'normalize.js'));
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
async function start(dist) {
  const port = await freePort();
  const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-probe-')));
  const child = spawn(process.execPath, [path.join(dist, 'server.js')], { cwd: path.dirname(dist), env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox }, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`${base}/health`)).ok) break; } catch {} await sleep(100); }
  const api = async (method, route, body) => {
    const t0 = performance.now();
    const r = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    await r.json();
    if (r.status !== 200) throw new Error(`${method} ${route}: ${r.status}`);
    return performance.now() - t0;
  };
  return { api, stop: () => { child.kill(); fs.rmSync(sandbox, { recursive: true, force: true }); } };
}
const res = Object.fromEntries(builds.map(([l]) => [l, { rename: [], box: [] }]));
for (let run = 0; run < 5; run++) {
  for (const [label, dist] of builds) {
    const s = await start(dist);
    try {
      await s.api('POST', '/api/elements/sync', { elements: scene, timestamp: new Date().toISOString() });
      const t = [];
      for (let i = 0; i < 45; i++) { const ms = await s.api('PUT', '/api/elements/n_a', { name: `Frame ${i}` }); if (i >= 15) t.push(ms); }
      res[label].rename.push(median(t));
      const box = prepareElement({ id: 'probe_u', type: 'rectangle', x: 7040, y: 1240, width: 200, height: 60, frameId: 'n_a', text: '주문 알림 서비스' });
      await s.api('POST', '/api/elements', box);
      const u = [];
      for (let i = 0; i < 45; i++) { const ms = await s.api('PUT', '/api/elements/probe_u', { x: box.x + (i % 2 === 0 ? 10 : 0) }); if (i >= 15) u.push(ms); }
      res[label].box.push(median(u));
    } finally { s.stop(); }
  }
}
for (const [label] of builds) {
  const r = res[label];
  console.log(`[${label}] frame rename per-run medians ${r.rename.map(v => v.toFixed(3)).join(', ')} (median ${median(r.rename).toFixed(3)}, max ${Math.max(...r.rename).toFixed(3)}); box move ${r.box.map(v => v.toFixed(3)).join(', ')} (median ${median(r.box).toFixed(3)}, max ${Math.max(...r.box).toFixed(3)})`);
}
