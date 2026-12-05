// Exports one frame of each hand-made scene from a real Chromium tab and saves the PNGs.
// Run from the repo root after `npm run build`: node .scratch/archdraw-redesign/evidence/05/fix/capture.mjs <before|after>
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { overlappingFramesScene, arrowAcrossFramesScene } from '../../../../../tests/browser/fixtures.mjs';

const label = process.argv[2] ?? 'run';
const outDir = new URL('.', import.meta.url).pathname;
const port = await new Promise(resolve => {
  const probe = createServer().listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => resolve(port)); });
});
const home = mkdtempSync(join(tmpdir(), 'archdraw-capture-'));
const server = spawn(process.execPath, ['dist/server.js'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), LOG_LEVEL: 'error', HOME: home, ARCHDRAW_PROJECT_ROOT: home },
  stdio: 'inherit',
});
const url = `http://127.0.0.1:${port}`;
const post = async (path, body) => (await fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();

const cases = [
  { name: 'overlap', scene: overlappingFramesScene(), frame: 'Frame A', own: 'Alpha box', other: 'Bravo box' },
  { name: 'arrow', scene: arrowAcrossFramesScene(), frame: 'Frame B', own: 'Bravo box', other: 'Arrow label' },
];

const browser = await chromium.launch();
try {
  for (let i = 0; i < 50 && !(await fetch(`${url}/health`).then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  for (const c of cases) {
    await post('/api/elements/sync', { elements: c.scene });
    await page.goto(url);
    await page.getByRole('button', { name: 'Sync to Backend', exact: true }).and(page.locator(':enabled')).waitFor();
    const svg = (await post('/api/export/image', { format: 'svg', frame: c.frame })).data;
    const png = (await post('/api/export/image', { format: 'png', frame: c.frame })).data;
    const file = join(outDir, `${label}-hand-made-${c.name}.png`);
    writeFileSync(file, Buffer.from(png, 'base64'));
    console.log(`[${c.name}] ${c.frame} svg has own "${c.own}": ${svg.includes(c.own)} | other frame's "${c.other}": ${svg.includes(c.other)} | png ${label}-hand-made-${c.name}.png`);
  }
} finally {
  await browser.close();
  server.kill();
}
