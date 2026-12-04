#!/usr/bin/env node
// PR 04 check of the drawing comparison on real content. The unit check and
// tab-check.mjs use about a dozen hand-made elements. This imports the probe
// scene (snapshot session31-q12-steps-v1: 37 drawings, 2731 elements) with a
// real tab open, lets the tab sync it, and then writes one box in every
// drawing without reading, letting the tab sync after each write. A write
// refused here would be a drawing the tab changed on its own.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/04/snapshot-check.mjs
//
// Prints one JSON line with the number of writes, refusals and tab syncs.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const SNAPSHOT = path.join(os.homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw');
const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-snap04-')));
const project = path.join(sandbox, 'proj');
fs.mkdirSync(path.join(project, '.git'), { recursive: true });
fs.copyFileSync(SNAPSHOT, path.join(project, 'probe.excalidraw'));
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

const mcp = new Mcp();
let browser;
const result = { writes: 0, refused: [], tabSyncs: 0 };
try {
  await mcp.init();
  const started = await mcp.call('session_start', { projectPath: project });
  const url = started.text.match(/https?:\/\/127\.0\.0\.1:\d+/)?.[0];
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  page.on('response', r => { if (r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST') result.tabSyncs++; });
  await page.goto(url);
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await syncButton.waitFor({ state: 'visible', timeout: 60000 });
  while (!(await syncButton.isEnabled())) await sleep(200);
  const imported = await mcp.call('import_scene', { filePath: 'probe.excalidraw' });
  if (imported.isError) throw new Error(imported.text);
  const canvas = await page.locator('canvas.interactive').boundingBox();
  const idle = { x: canvas.x + canvas.width - 40, y: canvas.y + canvas.height - 120 };
  const tabSyncs = async () => {
    const before = result.tabSyncs;
    await sleep(1500);
    const deadline = Date.now() + 15000;
    while (result.tabSyncs === before && Date.now() < deadline) {
      await page.mouse.click(idle.x, idle.y);
      const until = Date.now() + 3000;
      while (result.tabSyncs === before && Date.now() < until) await sleep(100);
    }
    await sleep(300);
    return result.tabSyncs > before;
  };
  if (!(await tabSyncs())) throw new Error('the tab did not sync the imported scene');

  const scene = (await (await fetch(`${url}/api/elements`)).json()).elements;
  const frames = scene.filter(el => el.type === 'frame');
  for (const frame of frames) {
    const box = scene.find(el => el.frameId === frame.id && el.type === 'rectangle');
    if (!box) continue;
    const answer = await mcp.call('update_element', { id: box.id, backgroundColor: '#ffec99' });
    result.writes++;
    if (answer.isError) result.refused.push({ frame: frame.name, text: answer.text.slice(0, 160) });
    if (!(await tabSyncs())) throw new Error(`the tab did not sync after the write to ${frame.name}`);
  }
  result.frames = frames.length;
  result.sceneElements = scene.length;
  console.log(JSON.stringify(result));
  if (result.refused.length > 0) process.exitCode = 1;
} finally {
  await browser?.close();
  await mcp.call('session_end', {}).catch(() => {});
  mcp.child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
