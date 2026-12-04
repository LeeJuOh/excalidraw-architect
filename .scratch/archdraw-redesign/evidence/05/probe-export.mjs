#!/usr/bin/env node
// PR 05 performance probe. Times POST /api/export/image on the 2731-element
// probe scene (snapshot session31-q12-steps-v1) while a real headless Chromium
// tab renders the image. Starts its own canvas server from --build under a
// throwaway HOME, so it never touches a live canvas.
//
//   node probe-export.mjs --build <dir holding dist/> --label main --runs 5 --port 51960 [--frame n_a] [--whole]
//
// --whole times the whole-canvas export, --frame <id> one drawing; both may be
// given and then alternate run by run. --save <file.png> keeps the last image.
// One JSON line per run goes to stdout.
// `tabMs` is when the tab posted its result; the server then waits a fixed 3 s
// for other tabs before it answers, so `totalMs` is about tabMs + 3000.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const argv = process.argv.slice(2);
const flag = name => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? undefined : argv[i + 1];
};
const build = path.resolve(flag('build') ?? '.');
const label = flag('label') ?? path.basename(build);
const runs = Number(flag('runs') ?? 5);
const port = Number(flag('port') ?? 51960);
const frame = flag('frame');
const cases = [
  ...(argv.includes('--whole') ? [{ name: 'whole', body: { format: 'png' } }] : []),
  ...(frame ? [{ name: `frame:${frame}`, body: { format: 'png', frame } }] : [])
];
if (cases.length === 0) throw new Error('pass --whole, --frame <id>, or both');

const snapshot = path.join(os.homedir(), '.excalidraw-architect', 'snapshots', 'excalidraw-architect-10a92a5b', 'session31-q12-steps-v1.excalidraw');
const scene = JSON.parse(fs.readFileSync(snapshot, 'utf-8'));
const base = `http://127.0.0.1:${port}`;
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-probe-'));

const server = spawn(process.execPath, [path.join(build, 'dist', 'server.js')], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), LOG_LEVEL: 'error', HOME: home, ARCHDRAW_PROJECT_ROOT: home },
  stdio: ['ignore', 'ignore', 'inherit']
});

async function waitForHealth() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${base}/health`)).ok) return;
    } catch { /* not up yet */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('canvas server did not start');
}

function pngSize(base64) {
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

let browser;
try {
  await waitForHealth();
  const seeded = await fetch(`${base}/api/elements/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ elements: scene.elements, timestamp: new Date().toISOString() })
  });
  if (!seeded.ok) throw new Error(`seeding failed: ${seeded.status}`);
  const stored = (await (await fetch(`${base}/api/elements`)).json()).elements.length;

  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  let resultPostedAt = null;
  page.on('request', request => {
    if (request.method() === 'POST' && request.url().endsWith('/api/export/image/result')) resultPostedAt = performance.now();
  });
  await page.goto(base);
  // The tab refuses to export until the scene is fully loaded; this button
  // turns on at the same moment.
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await syncButton.waitFor({ state: 'visible', timeout: 60000 });
  while (!(await syncButton.isEnabled())) await page.waitForTimeout(200);
  console.error(`# ${label}: ${stored} elements stored, tab loaded, load ${os.loadavg().map(n => n.toFixed(2)).join(' ')}`);

  for (let run = 1; run <= runs; run++) {
    for (const testCase of cases) {
      resultPostedAt = null;
      const started = performance.now();
      let status = 0;
      let body = null;
      let error = null;
      try {
        const response = await fetch(`${base}/api/export/image`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(testCase.body),
          signal: AbortSignal.timeout(45000)
        });
        status = response.status;
        body = await response.json();
      } catch (caught) {
        error = caught.message;
      }
      const totalMs = Math.round(performance.now() - started);
      const tabMs = resultPostedAt === null ? null : Math.round(resultPostedAt - started);
      const size = body?.success ? pngSize(body.data) : null;
      if (size && flag('save')) fs.writeFileSync(flag('save'), Buffer.from(body.data, 'base64'));
      console.log(JSON.stringify({
        label, case: testCase.name, run, status, ok: Boolean(body?.success && size),
        totalMs, tabMs, png: size, bytes: body?.data ? Math.round(body.data.length * 0.75) : 0,
        error: error ?? (body?.success ? null : body?.error ?? null)
      }));
    }
  }
} finally {
  await browser?.close();
  server.kill();
  fs.rmSync(home, { recursive: true, force: true });
}
