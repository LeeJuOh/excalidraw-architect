// THROWAWAY prototype harness: boots dist/server.js with a sandbox HOME and a
// Playwright Chromium tab. Mirrors scripts/check-fonts.mjs startServer().
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path, { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const repoRoot = '/Users/leejuo/Desktop/project/excalidraw-architect';
export const dist = join(repoRoot, 'dist');
export const { prepareElement } = await import(pathToFileURL(join(dist, 'core', 'normalize.js')).href);
export const { estimateTextSize } = await import(pathToFileURL(join(dist, 'core', 'frames.js')).href);
const pw = await import(pathToFileURL(join(repoRoot, 'node_modules', 'playwright', 'index.mjs')).href);
export const chromium = pw.chromium;

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function startServer() {
  const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-proto03-')));
  const port = 38000 + Math.floor(Math.random() * 2000);
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [join(dist, 'server.js')], {
    cwd: repoRoot,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox },
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', c => { stderr += c; });
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* booting */ }
    await sleep(100);
  }
  const api = async (method, route, body) => {
    const r = await fetch(`${base}${route}`, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, json: await r.json() };
  };
  const stop = () => { child.kill(); fs.rmSync(sandbox, { recursive: true, force: true }); };
  return { base, api, stop, stderr: () => stderr };
}

// Reach the Excalidraw imperative API through the React fiber (prototype only;
// the real build would call excalidrawAPI.getSceneElements() inside App.tsx).
export const FIBER_PROBE = `(() => {
  const root = document.querySelector('.excalidraw');
  if (!root) return null;
  const key = Object.keys(root).find(k => k.startsWith('__reactFiber$'));
  let f = root[key];
  for (let i = 0; f && i < 200; i++, f = f.return) {
    const s = f.stateNode;
    if (s && typeof s === 'object' && s.scene && typeof s.scene.getNonDeletedElements === 'function') {
      window.__exApp = s; return true;
    }
  }
  return false;
})()`;
