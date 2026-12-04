#!/usr/bin/env node
// PR 04 check of one race in a real tab. The user clicked shortly before an
// agent write lands, so the tab's 1200 ms sync timer is armed. The write
// sets a label in a font family the tab has not loaded yet, so the tab waits
// for that font file before it applies the write. If the timer fires during that
// wait, the tab syncs the scene from before the write.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/04/race-check.mjs [--font-delay <ms>] [offsets ms...]
//
// --font-delay holds every font file response that long, standing in for a
// slow font load.
//
// For each offset: click, wait <offset> ms, update a box label in a font
// family not used before, wait for the tab, then write the same drawing again without a
// read. Prints one JSON line per offset: whether the second write was refused
// and whether the server still had the first write after the tab synced.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const args = process.argv.slice(2);
const delayAt = args.indexOf('--font-delay');
const fontDelay = delayAt >= 0 ? Number(args.splice(delayAt, 2)[1]) : 0;
const offsets = args.map(Number);
if (offsets.length === 0) offsets.push(700, 900, 1000, 1100, 1150);
const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-race04-')));
const project = path.join(sandbox, 'proj');
fs.mkdirSync(path.join(project, '.git'), { recursive: true });
const env = { ...process.env, HOME: sandbox, LOG_LEVEL: 'error' };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

class Mcp {
  constructor() {
    this.child = spawn(process.execPath, [path.join(repo, 'dist', 'index.js')], { cwd: project, env, stdio: ['pipe', 'pipe', 'pipe'] });
    this.nextId = 1;
    this.pending = new Map();
    let buffer = '';
    this.child.stdout.on('data', chunk => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines.filter(l => l.trim())) {
        const message = JSON.parse(line);
        this.pending.get(message.id)?.(message);
        this.pending.delete(message.id);
      }
    });
    this.child.stderr.on('data', () => {});
  }
  request(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`MCP ${method} timed out`)), 30000);
      this.pending.set(id, message => { clearTimeout(timer); resolve(message); });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }
  async init() {
    await this.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'archdraw-tab-check', version: '0.0.0' } });
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  }
  async call(name, args = {}) {
    const response = await this.request('tools/call', { name, arguments: args });
    if (response.error) throw new Error(`${name}: ${JSON.stringify(response.error)}`);
    return { isError: response.result.isError === true, text: response.result.content.map(c => c.text ?? '').join('\n') };
  }
}

// A font family per attempt that the scene has not used, so the tab loads a file.
const FAMILIES = [5, 7, 8, 1, 3, 9, 2];

const mcp = new Mcp();
let browser;
try {
  await mcp.init();
  const started = await mcp.call('session_start', { projectPath: project });
  const url = started.text.match(/https?:\/\/127\.0\.0\.1:\d+/)?.[0];
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  let syncs = 0;
  page.on('response', r => { if (r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST') syncs++; });
  let fonts = 0;
  await page.route(/\.woff2$/, async route => { fonts++; if (fontDelay) await sleep(fontDelay); await route.continue(); });
  await page.goto(url);
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await syncButton.waitFor({ state: 'visible', timeout: 60000 });
  while (!(await syncButton.isEnabled())) await sleep(200);
  await mcp.call('batch_create_elements', { elements: [
    { id: 'F', type: 'frame', name: 'race', x: 0, y: 0, width: 700, height: 300 },
    { id: 'X', type: 'rectangle', x: 40, y: 80, width: 200, height: 60, frameId: 'F', text: 'start' },
    { id: 'Y', type: 'rectangle', x: 400, y: 80, width: 200, height: 60, frameId: 'F', text: 'other' }
  ] });
  const canvas = await page.locator('canvas.interactive').boundingBox();
  const idle = { x: canvas.x + canvas.width - 250, y: canvas.y + canvas.height - 160 };
  const settle = async () => {
    const before = syncs;
    await sleep(1500);
    await page.mouse.click(idle.x, idle.y);
    const deadline = Date.now() + 6000;
    while (syncs === before && Date.now() < deadline) await sleep(100);
    await sleep(300);
  };
  await settle();

  for (const [i, offset] of offsets.entries()) {
    const fontFamily = FAMILIES[i % FAMILIES.length];
    const text = `label ${i} in font ${fontFamily}`;
    const syncsBefore = syncs;
    const fontsBefore = fonts;
    await page.mouse.click(idle.x - 3, idle.y - 3);
    await sleep(offset);
    const first = await mcp.call('update_element', { id: 'X', text, fontFamily });
    await sleep(2500);
    const stored = (await (await fetch(`${url}/api/elements`)).json()).elements;
    const bound = stored.find(el => el.type === 'text' && el.containerId === 'X');
    const serverHasWrite = (stored.find(el => el.id === 'X')?.label?.text ?? bound?.originalText ?? bound?.text) === text;
    const second = await mcp.call('update_element', { id: 'Y', text: `other ${i}` });
    console.log(JSON.stringify({
      offsetMs: offset, fontDelayMs: fontDelay, fontFiles: fonts - fontsBefore, firstRefused: first.isError, tabSyncs: syncs - syncsBefore,
      serverHasFirstWriteAfterSync: serverHasWrite, secondRefused: second.isError
    }));
    if (second.isError) await mcp.call('describe_scene');
    await settle();
  }
} finally {
  await browser?.close();
  await mcp.call('session_end', {}).catch(() => {});
  mcp.child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
