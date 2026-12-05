#!/usr/bin/env node
// PR 06 pictures for the operator. Starts its own canvas session (a temporary
// HOME, so no other session is listed or touched), draws each scene through
// the canvas server's HTTP API with a real Chromium tab open, acts as the
// user in that tab where the picture needs it, and exports the PNG through the
// server's own image export (the tab renders it). UI-only pictures are tab
// screenshots. The session is ended at the end.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/06/shots.mjs <out dir>
//
// Writes one PNG per picture and measured.json (the tab's scene at each
// export) into <out dir>.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const bin = path.join(repo, 'dist', 'bin.js');
const out = path.resolve(process.argv[2] ?? 'shots');
fs.mkdirSync(out, { recursive: true });
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-shots-home-'));
const project = fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-shots-proj-'));
fs.mkdirSync(path.join(project, '.git'));

function cli(args) {
  const result = spawnSync(process.execPath, [bin, ...args], { cwd: project, encoding: 'utf-8', env: { ...process.env, HOME: home } });
  if (result.status !== 0) throw new Error(`${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout ? JSON.parse(result.stdout) : null;
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const S = { strokeWidth: 2, fillStyle: 'solid', strokeColor: '#1e1e1e', backgroundColor: '#ffffff', roughness: 1 };
const blue = { strokeColor: '#1971c2', backgroundColor: '#a5d8ff' };
const yellow = { strokeColor: '#e8590c', backgroundColor: '#ffec99' };
const label = (text, extra = {}) => ({ label: { text, fontSize: 16, ...extra } });
const cylinder = (id, x, y, text, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 80, ...label(text), ...S, ...blue, ...extra, customData: { archdraw: { part: 'cylinder' } } });
const queue = (id, x, y, text, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 60, ...label(text), ...S, ...yellow, ...extra, customData: { archdraw: { part: 'queue' } } });
const box = (id, x, y, text, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 60, ...label(text), ...S, ...extra });
const arrow = (id, from, to, text) => ({ id, type: 'arrow', x: 0, y: 0, start: { id: from }, end: { id: to }, endArrowhead: 'arrow', ...S, ...(text ? label(text) : {}) });

// Pictures 1 and 2 share this scene.
const flow = [
  box('api', 40, 60, 'order-api'),
  cylinder('db', 400, 50, 'orders DB'),
  queue('q', 400, 440, 'order-events'),
  box('billing', 800, 440, 'billing'),
  arrow('w', 'api', 'db', 'writes'),
  arrow('p', 'api', 'q', 'publishes'),
  arrow('c', 'q', 'billing', 'consumes')
];
const longText = 'orders DB\nPostgreSQL 16\nprimary + 2 replicas\nwritten by order-api\nread by billing';
const longQueue = 'order-events\nKafka topic\n12 partitions\nkept 7 days\nread by billing';
const long = [
  cylinder('ldb', 40, 60, longText),
  queue('lq', 360, 60, longQueue),
  box('lbox', 680, 60, longText, { height: 80 })
];

const { session: key, url } = cli(['session', 'start', '--project', project]);
const api = async (method, p, body) => {
  const res = await fetch(`${url}${p}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${p}: ${JSON.stringify(json)}`);
  return json;
};
const measured = {};
const only = process.env.ONLY?.split(',');
const want = n => !only || only.includes(n);
const debug = process.env.DEBUG_DIR;
let shotNo = 0;
const snap = async (page, what) => { if (debug) await page.screenshot({ path: path.join(debug, `${String(++shotNo).padStart(2, '0')}-${what}.png`) }); };
let browser;
try {
  browser = await chromium.launch();

  async function openTab(dark = false, deviceScaleFactor = 1) {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor });
    const page = await context.newPage();
    return page;
  }
  const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });
  async function ready(page) {
    await syncButton(page).waitFor({ state: 'visible', timeout: 60000 });
    while (!(await syncButton(page).isEnabled())) await page.waitForTimeout(200);
    await page.waitForTimeout(1500);
  }
  // A fresh scene: the tab leaves first, so no pending sync of the old scene
  // lands after the clear. Then the tab opens on the new scene (scroll 0, zoom 1).
  async function scene(page, elements) {
    await page.goto('about:blank');
    await sleep(500);
    await api('DELETE', '/api/elements/clear');
    await api('POST', '/api/elements/batch', { elements });
    await page.goto(url);
    await ready(page);
    const origin = await page.locator('.excalidraw').boundingBox();
    return (x, y) => ({ x: origin.x + x, y: origin.y + y });
  }
  const summary = els => els.filter(e => !e.isDeleted).map(e => {
    if (e.type === 'arrow') return { id: e.id, arrow: [e.startBinding?.elementId ?? null, e.endBinding?.elementId ?? null], x: Math.round(e.x), y: Math.round(e.y), points: e.points.map(p => p.map(Math.round)) };
    if (e.containerId) return { id: e.id, labelOf: e.containerId, fontSize: e.fontSize, lines: e.text.split('\n').length };
    const box = { x: Math.round(e.x), y: Math.round(e.y), w: Math.round(e.width), h: Math.round(e.height) };
    if (e.customData?.archdraw?.decorationOf) {
      const ys = e.points.slice(0, 33).map(p => p[1]);
      const xs = e.points.map(p => e.x + p[0]), yy = e.points.map(p => e.y + p[1]);
      return { id: e.id, lineOf: e.customData.archdraw.decorationOf, box: { x: Math.round(Math.min(...xs)), y: Math.round(Math.min(...yy)), w: Math.round(Math.max(...xs) - Math.min(...xs)), h: Math.round(Math.max(...yy) - Math.min(...yy)) }, cap: +(Math.max(...ys) - Math.min(...ys)).toFixed(1), fill: e.backgroundColor, stroke: e.strokeColor };
    }
    if (!e.customData?.archdraw) return { id: e.id, type: e.type, ...box, fill: e.backgroundColor, stroke: e.strokeColor };
    return { id: e.id, part: e.customData.archdraw.part, ...box, fill: e.backgroundColor, stroke: e.strokeColor, named: e.customData.archdraw };
  });
  // What the tab holds, from a Sync the server never gets.
  async function peekTab(page) {
    let caught;
    const abort = async route => { caught = route.request().postDataJSON().elements; await route.abort(); };
    await page.route('**/api/elements/sync', abort);
    await syncButton(page).click();
    for (let i = 0; i < 50 && caught === undefined; i++) await sleep(100);
    await page.unroute('**/api/elements/sync', abort);
    return caught ?? [];
  }
  async function exportPng(page, name) {
    await sleep(2500); // past the tab's autosync debounce
    const tab = await peekTab(page);
    measured[name] = { order: tab.filter(e => !e.isDeleted).map(e => e.id), elements: summary(tab) };
    const result = await api('POST', '/api/export/image', { format: 'png', background: true });
    fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(result.data, 'base64'));
  }
  const empty = async (page, at) => { const p = at(1450, 900); await page.mouse.click(p.x, p.y); };
  async function drag(page, from, to, steps = 12) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps });
    await page.mouse.up();
  }
  async function resizeDb(page, at) {
    const c = at(500, 90);
    await page.mouse.click(c.x, c.y);
    const h = at(608, 138);
    await drag(page, h, { x: h.x + 240, y: h.y + 200 });
    await empty(page, at);
  }

  const page = await openTab();

  // 1. Default size, agent-drawn arrows.
  let at, p;
  if (want('1')) {
  at = await scene(page, flow);
  await exportPng(page, '01-cylinder-and-queue-at-default-size-next-to-plain-boxes-with-agent-arrows');

  // 2. The user drags the cylinder's bottom-right handle +240, +200.
  await resizeDb(page, at);
  await exportPng(page, '02-cylinder-after-user-resize-240-wider-200-taller-cap-and-label-unchanged');

  }

  // 3. Long labels of five lines.
  if (want('3')) {
  at = await scene(page, long);
  await exportPng(page, '03-cylinder-and-queue-with-five-line-labels-line-follows-grown-body-box-for-comparison');

  }

  // 4. A filled cylinder; the user drops an arrow in its middle, then drags
  // the cylinder by its inside (clear of the label).
  if (want('4')) {
  const filled = { ...cylinder('fdb', 400, 200, 'orders DB'), width: 240, height: 120 };
  // A filled plain box below gets the same drop and move, for comparison.
  const control = box('ctl', 400, 600, 'filled box', { ...blue, width: 240, height: 120 });
  at = await scene(page, [box('src', 40, 230, 'order-api'), filled, control]);
  await empty(page, at);
  await snap(page, '4-start');
  await page.keyboard.press('a');
  await snap(page, '4-arrow-tool');
  // Start clear of the style panel the arrow tool opens on the left.
  await drag(page, at(320, 520), at(520, 260));
  await snap(page, '4-arrow-drawn');
  await page.keyboard.press('Escape');
  await page.keyboard.press('a');
  await drag(page, at(320, 900), at(520, 660));
  await page.keyboard.press('Escape');
  await exportPng(page, '04a-filled-cylinder-with-user-arrow-dropped-in-its-middle-filled-box-below-for-comparison');
  await page.keyboard.press('v');
  await drag(page, at(440, 300), at(740, 450));
  await empty(page, at);
  await drag(page, at(440, 700), at(740, 750));
  await empty(page, at);
  await exportPng(page, '04b-filled-cylinder-and-box-moved-by-the-user-arrows-follow');

  }

  // 5. Overlapping boxes; the cylinder goes to the back, the queue to the front.
  if (want('5')) {
  at = await scene(page, [
    { ...queue('q5', 600, 330, 'order-events'), width: 220 },
    box('A', 200, 150, 'box A', { width: 200, height: 100, backgroundColor: '#ffc9c9' }),
    { ...cylinder('db5', 340, 200, 'orders DB'), width: 220, height: 90 },
    box('B', 520, 270, 'box B', { width: 200, height: 100, backgroundColor: '#b2f2bb' })
  ]);
  await exportPng(page, '05a-before-overlapping-boxes-cylinder-in-the-middle-queue-at-the-back');
  p = at(470, 245);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await page.getByText('Send to back').first().click();
  p = at(780, 360);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await page.getByText('Bring to front').first().click();
  await empty(page, at);
  await exportPng(page, '05b-cylinder-sent-to-back-queue-brought-to-front-label-and-bars-visible');

  }

  // 6a. Copy the cylinder's style (Ctrl+Alt+C) and paste it onto a box (Ctrl+Alt+V).
  if (want('6a')) {
  at = await scene(page, [cylinder('sdb', 80, 100, 'orders DB'), box('target', 440, 110, 'target box')]);
  p = at(180, 140);
  await page.mouse.click(p.x, p.y);
  await page.keyboard.press('ControlOrMeta+Alt+c');
  p = at(540, 140);
  await page.mouse.click(p.x, p.y);
  await page.keyboard.press('ControlOrMeta+Alt+v');
  await sleep(500);
  await page.screenshot({ path: path.join(out, '06a-tab-limit-cylinder-style-pasted-onto-box-box-selected.png'), clip: { x: 0, y: 0, width: 900, height: 400 } });
  await empty(page, at);
  await exportPng(page, '06a-limit-cylinder-style-pasted-onto-box-box-turns-invisible');

  }

  // 6b. The Background swatch of a selected filled cylinder, next to a selected filled box.
  if (want('6b')) {
  // A fresh tab for this UI crop: the style panel's Stroke, Background and
  // Fill rows, with the selected shape beside them. (At deviceScaleFactor 2
  // headless Chromium clips every label's first and last glyph, a plain box's
  // too, so this stays at 1.)
  await page.goto('about:blank'); // one tab on the canvas at a time
  const sharp = await openTab(false, 1);
  at = await scene(sharp, [cylinder('bdb', 300, 140, 'orders DB'), box('bbox', 300, 300, 'filled box', blue)]);
  const crop = { x: 0, y: 120, width: 560, height: 280 };
  p = at(400, 180);
  await sharp.mouse.click(p.x, p.y);
  await sleep(800);
  await sharp.screenshot({ path: path.join(out, '06b-limit-style-panel-of-selected-filled-cylinder-background-swatch.png'), clip: crop });
  await empty(sharp, at);
  p = at(400, 330);
  await sharp.mouse.click(p.x, p.y);
  await sleep(800);
  await sharp.screenshot({ path: path.join(out, '06b-compare-style-panel-of-selected-filled-box.png'), clip: crop });
  await empty(sharp, at);
  await sharp.context().close();

  }

  // 6c. Pictures 1-3 in a dark tab (the browser asks for dark; the tab follows
  // prefers-color-scheme when it has no saved theme). Tab screenshots, plus
  // what the server export gives from that tab.
  if (want('6c')) {
  await page.close(); // one tab at a time: an export goes to every open tab
  const darkPage = await openTab(true);
  at = await scene(darkPage, flow);
  await darkPage.screenshot({ path: path.join(out, '06c-dark-tab-picture-1-scene.png'), clip: { x: 0, y: 0, width: 1100, height: 620 } });
  await exportPng(darkPage, '06c-dark-tab-picture-1-scene-server-export');
  await resizeDb(darkPage, at);
  await sleep(2500);
  await darkPage.screenshot({ path: path.join(out, '06c-dark-tab-picture-2-scene-resized.png'), clip: { x: 0, y: 0, width: 1100, height: 620 } });
  at = await scene(darkPage, long);
  await darkPage.screenshot({ path: path.join(out, '06c-dark-tab-picture-3-scene-long-labels.png'), clip: { x: 0, y: 0, width: 1100, height: 400 } });
  }
} finally {
  const file = path.join(out, 'measured.json');
  const before = only && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf-8')) : {};
  fs.writeFileSync(file, JSON.stringify({ ...before, ...measured }, null, 2));
  await browser?.close();
  spawnSync(process.execPath, [bin, 'session', 'end', key], { cwd: project, env: { ...process.env, HOME: home } });
  console.log(JSON.stringify({ key, url, out }, null, 2));
}
