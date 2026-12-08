// node show.mjs <scene.json> <out.png> [keep]  -> loads a saved scene into a new canvas session and exports it.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const [sceneFile, outPng, keep] = process.argv.slice(2);
const bin = `${repo}/dist/bin.js`;
const started = JSON.parse(execFileSync(process.execPath, [bin, 'session', 'start', '--project', repo], { encoding: 'utf8' }));
const raw = JSON.parse(fs.readFileSync(sceneFile, 'utf8'));
const elements = raw.elements ?? raw;
const r = await fetch(`${started.url}/api/elements/sync`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ elements, timestamp: new Date().toISOString() }) });
console.log('sync', r.status, (await r.text()).slice(0, 200));
const { chromium } = await import(pathToFileURL(`${repo}/node_modules/playwright/index.mjs`).href);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(started.url);
  await page.waitForSelector('.excalidraw', { timeout: 30000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => document.fonts.ready);
  const exp = await fetch(`${started.url}/api/export/image`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ format: 'png' }) });
  const body = await exp.json();
  if (body.success) fs.writeFileSync(outPng, Buffer.from(body.data, 'base64')); else console.log('export failed', body.error);
  const n = (await (await fetch(`${started.url}/api/elements`)).json()).elements.length;
  console.log('elements on server', n, 'of', elements.length);
} finally {
  await browser.close();
  if (!keep) execFileSync(process.execPath, [bin, 'session', 'end', started.session], { stdio: 'inherit' });
  else console.log('kept', started.session, started.url);
}
