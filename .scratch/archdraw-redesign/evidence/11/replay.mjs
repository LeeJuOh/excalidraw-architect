#!/usr/bin/env node
// Sends the drawing calls of a finished run to a fresh canvas again, without a
// model, with a tab open. Shows what the server and the tab in dist/ make of
// the same calls, so a drawing fault can be repeated and a fix checked.
//
//   node replay.mjs <run folder> <out folder>
//
// Writes scene.json (the server's elements), tab.json (the tab's), final.png
// and steps.json: after each call, how far the tab's arrows are from the
// server's, the texts only the tab holds, and the labels whose words in the tab
// are not the ones the agent wrote last.

import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL, fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const [run, out] = process.argv.slice(2).map(p => path.resolve(p));
const bin = path.join(repo, 'dist', 'bin.js');
const project = JSON.parse(fs.readFileSync(path.join(run, 'checks.json'), 'utf8')).cwd;
const WRITES = new Set(['batch_create_elements', 'create_element', 'update_element', 'delete_element', 'align_elements', 'distribute_elements', 'duplicate_elements', 'group_elements', 'ungroup_elements']);
fs.mkdirSync(out, { recursive: true });

// The server names an element the agent gave no id, and each run gets other
// names. The nth name in a call's result stands for the nth one here.
const idsIn = text => [...new Set([...text.matchAll(/\\*"id\\*": *\\*"([^"\\]+)/g)].map(m => m[1]))];
const calls = [];
const byUse = new Map();
for (const line of fs.readFileSync(path.join(run, 'transcript.jsonl'), 'utf8').split('\n').filter(Boolean)) {
  const content = JSON.parse(line).message?.content;
  for (const part of Array.isArray(content) ? content : []) {
    if (part.type === 'tool_result' && byUse.has(part.tool_use_id)) byUse.get(part.tool_use_id).ids = idsIn(JSON.stringify(part.content));
    if (part.type !== 'tool_use') continue;
    const name = part.name.split('__').pop();
    if (!WRITES.has(name)) continue;
    const call = { name, input: part.input, ids: [] };
    calls.push(call);
    byUse.set(part.id, call);
  }
}

const env = { ...process.env, HOME: fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-replay-')), LOG_LEVEL: 'error' };
const started = JSON.parse(execFileSync(process.execPath, [bin, 'session', 'start', '--project', project], { encoding: 'utf8', env }));

const mcp = spawn(process.execPath, [bin], { env, stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map();
createInterface({ input: mcp.stdout }).on('line', line => {
  const message = JSON.parse(line);
  waiting.get(message.id)?.(message);
});
let id = 0;
const send = (method, params) => new Promise(resolve => {
  waiting.set(++id, resolve);
  mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
});
const tool = async (name, args) => {
  const { result, error } = await send('tools/call', { name, arguments: args });
  const text = (result?.content ?? []).map(c => c.text ?? '').join('\n');
  if (error || result.isError) console.log('refused:', name, (error?.message ?? text).slice(0, 200));
  return text;
};

const { chromium } = await import(pathToFileURL(path.join(repo, 'node_modules/playwright/index.mjs')).href);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(started.url);
  await page.waitForSelector('.excalidraw canvas');
  let messages = 0;
  page.on('websocket', ws => ws.on('framereceived', () => { messages += 1; }));
  await page.reload();
  await page.waitForSelector('.excalidraw canvas');
  const inTab = () => page.evaluate(() => {
    const node = document.querySelector('.excalidraw');
    let fiber = node[Object.keys(node).find(key => key.startsWith('__reactFiber'))];
    while (fiber && !fiber.stateNode?.scene) fiber = fiber.return;
    return JSON.parse(JSON.stringify(fiber.stateNode.scene.getNonDeletedElements()));
  });
  const onServer = async () => (await (await fetch(`${started.url}/api/elements`)).json()).elements;

  await send('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'replay', version: '0' } });
  mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  await tool('session_attach', { key: started.session });

  const steps = [];
  const renamed = new Map();
  for (const [i, call] of calls.entries()) {
    const input = JSON.parse(JSON.stringify(call.input), (_key, value) => renamed.get(value) ?? value);
    const ids = idsIn(await tool(call.name, input));
    if (ids.length === call.ids.length) call.ids.forEach((was, k) => { if (was !== ids[k]) renamed.set(was, ids[k]); });
    // Moving a frame sends a message per element; wait until the tab goes quiet.
    for (let seen = -1; seen !== messages;) {
      seen = messages;
      await page.waitForTimeout(250);
    }
    // The tab loads the fonts of the first texts before it shows them.
    const server = await onServer();
    let tab = await inTab();
    for (let tries = 0; tries < 20 && server.some(el => !tab.some(t => t.id === el.id)); tries++) {
      await page.waitForTimeout(250);
      tab = await inTab();
    }
    // An arrow the agent gave only a width and height has no points on the server.
    const ends = el => {
      const [first, last] = el.points ? [el.points[0], el.points.at(-1)] : [[0, 0], [el.width ?? 0, el.height ?? 0]];
      return [el.x + first[0], el.y + first[1], el.x + last[0], el.y + last[1]];
    };
    const pulledIn = server.filter(el => el.type === 'arrow').map(el => {
      const shown = tab.find(t => t.id === el.id);
      return shown ? Math.max(...ends(el).map((v, k) => Math.abs(v - ends(shown)[k]))) : NaN;
    });
    const known = new Set(server.flatMap(el => [el.id, ...(el.label ? [`label of ${el.id}`] : [])]));
    const stray = tab.filter(el => el.type === 'text' && !known.has(el.id) && !known.has(`label of ${el.containerId}`));
    const oldWords = server.filter(el => el.label).filter(el => {
      const shown = tab.find(t => t.containerId === el.id);
      const words = text => text.replace(/\s/g, '');
      return !shown || words(shown.text) !== words(el.label.text);
    });
    steps.push({
      step: i + 1, call: call.name, target: call.input.id ?? `${call.input.elements?.length} elements`, messages,
      arrowEndsOff: pulledIn.length ? Math.round(Math.max(...pulledIn) * 10) / 10 : 0,
      strayTexts: stray.map(el => el.text.split('\n')[0]),
      oldWords: oldWords.map(el => el.id)
    });
    const { strayTexts, ...rest } = steps.at(-1);
    console.log(JSON.stringify(rest), 'stray', strayTexts.length, 'old words', oldWords.length);
  }
  fs.writeFileSync(path.join(out, 'steps.json'), JSON.stringify(steps, null, 1));
  fs.writeFileSync(path.join(out, 'scene.json'), JSON.stringify(await onServer(), null, 1));
  fs.writeFileSync(path.join(out, 'tab.json'), JSON.stringify(await inTab(), null, 1));
  const response = await fetch(`${started.url}/api/export/image`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ format: 'png' })
  });
  fs.writeFileSync(path.join(out, 'final.png'), Buffer.from((await response.json()).data, 'base64'));
} finally {
  await browser.close();
  mcp.kill();
  execFileSync(process.execPath, [bin, 'session', 'end', started.session], { env });
}
