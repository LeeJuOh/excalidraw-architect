#!/usr/bin/env node
// Writes src/core/text-widths.ts: per-character glyph widths and line heights
// of every font family the server can emit, measured once in a real browser
// tab with the fonts Excalidraw loads. The server cannot measure text, so it
// sums these widths to know how the tab will lay a text out.
//
// Run after `npm run build` (it opens the built frontend):
//   node scripts/measure-text-widths.mjs
// Not part of `npm test`. Rerun it when the Excalidraw version changes.
// Glyphs without a font of their own (Hangul in most families) come from the
// system fallback font, so the table holds the widths of the machine that ran it.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path, { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(repoRoot, 'dist');
const outFile = join(repoRoot, 'src', 'core', 'text-widths.ts');
const { prepareElement } = await import(pathToFileURL(join(dist, 'core', 'normalize.js')).href);
const { chromium } = await import('@playwright/test');

// Excalidraw 0.18 FONT_FAMILY ids the server's normalizeFontFamily can emit.
const FAMILIES = { 1: 'Virgil', 2: 'Helvetica', 3: 'Cascadia', 5: 'Excalifont', 6: 'Nunito', 7: 'Lilita One', 8: 'Comic Shanns' };
const SIZE = 16;
const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const latin1 = Array.from({ length: 96 }, (_, i) => String.fromCharCode(0xa0 + i)).join('');
const CHARS = ascii + latin1 + '‐–—‘’“”•…←↑→↓↔⇒≈≠≤≥✓';
const HANGUL = '가나다라마바사아자차카타파하주문알림서비스결제승인처리기다시시도회큐에서받는쪽으로화살표항상파선실선우리시스템경계하나만그린다';

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-widths-')));
const port = 37000 + Math.floor(Math.random() * 2000);
const base = `http://127.0.0.1:${port}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function api(method, route, body) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`${method} ${route}: ${response.status}`);
  return response.json();
}

const child = spawn(process.execPath, [join(dist, 'server.js')], {
  cwd: repoRoot,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox },
  stdio: ['ignore', 'ignore', 'pipe']
});
let stderr = '';
child.stderr.on('data', chunk => { stderr += chunk; });
let browser;
try {
  const deadline = Date.now() + 8000;
  for (;;) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* booting */ }
    if (Date.now() > deadline) throw new Error(`canvas server did not start: ${stderr}`);
    await sleep(100);
  }
  // One text per family: after the tab syncs, each carries the line height
  // Excalidraw gave that family.
  await api('POST', '/api/elements/batch', {
    elements: Object.keys(FAMILIES).map((family, i) =>
      prepareElement({ id: `t${family}`, type: 'text', x: 40, y: 40 + i * 60, text: `Aa 가 ${FAMILIES[family]}`, fontFamily: Number(family) }))
  });

  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(base);
  await page.waitForSelector('.excalidraw', { timeout: 15000 });
  const sync = page.getByRole('button', { name: 'Sync to Backend' });
  await sync.waitFor({ timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector('.sync-controls button')?.disabled, null, { timeout: 15000 });

  const measured = await page.evaluate(async ({ families, chars, hangul, size }) => {
    // Excalidraw's getFontString: the family, then its fallbacks.
    const fontOf = (id, name) => `${size}px ${name}${id === '5' ? ', Xiaolai' : ''}, Segoe UI Emoji`;
    const ctx = document.createElement('canvas').getContext('2d');
    const out = {};
    for (const [id, name] of Object.entries(families)) {
      const font = fontOf(id, name);
      await document.fonts.load(font, chars + hangul);
      ctx.font = font;
      const em = ch => ctx.measureText(ch).width / size;
      const syllables = Array.from(hangul).map(em);
      out[id] = {
        loaded: document.fonts.check(`${size}px "${name}"`, 'Aa'),
        ems: Array.from(chars).map(em),
        cjk: syllables.reduce((a, b) => a + b, 0) / syllables.length,
        cjkSpread: Math.max(...syllables) - Math.min(...syllables)
      };
    }
    return out;
  }, { families: FAMILIES, chars: CHARS, hangul: HANGUL, size: SIZE });

  await sync.click();
  let lineHeights = {};
  for (let i = 0; i < 50 && Object.keys(lineHeights).length < Object.keys(FAMILIES).length; i++) {
    await sleep(200);
    const { elements } = await api('GET', '/api/elements');
    lineHeights = Object.fromEntries(elements.filter(el => el.type === 'text' && el.lineHeight).map(el => [el.fontFamily, el.lineHeight]));
  }

  const round = v => Math.round(v * 10000) / 10000;
  const families = {};
  for (const [id, name] of Object.entries(FAMILIES)) {
    const m = measured[id];
    if (!m.loaded) throw new Error(`font ${name} did not load`);
    if (!lineHeights[id]) throw new Error(`no line height synced for ${name}`);
    families[id] = { name, lineHeight: lineHeights[id], cjk: round(m.cjk), ems: m.ems.map(round) };
    console.log(`${id} ${name}: lineHeight ${lineHeights[id]}, Hangul ${m.cjk.toFixed(4)} em (spread ${m.cjkSpread.toFixed(4)}), 'a' ${m.ems[CHARS.indexOf('a')].toFixed(4)} em`);
  }

  const body = Object.entries(families).map(([id, f]) =>
    `  ${id}: { name: ${JSON.stringify(f.name)}, lineHeight: ${f.lineHeight}, cjk: ${f.cjk}, ems: [${f.ems.join(', ')}] }`).join(',\n');
  fs.writeFileSync(outFile, `// Generated by scripts/measure-text-widths.mjs in a browser tab (${process.platform}). Do not edit.
// For each Excalidraw font family: its line height, the mean width of a Hangul
// syllable (used for every CJK character), and the width of each character of
// TEXT_WIDTH_CHARS, all in em.

export interface FontWidths {
  name: string;
  lineHeight: number;
  cjk: number;
  ems: number[];
}

export const TEXT_WIDTH_CHARS = ${JSON.stringify(CHARS)};

export const FONT_WIDTHS: Record<number, FontWidths> = {
${body}
};
`);
  console.log(`wrote ${path.relative(repoRoot, outFile)}`);
} finally {
  await browser?.close();
  child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
