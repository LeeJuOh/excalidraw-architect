#!/usr/bin/env node
// PR 06 real check. A Claude Code host started with ARCHDRAW_BIN pointing at
// this checkout's build draws "order-api가 orders DB에 쓰고 billing이 읽는다"
// with a cylinder while a real Chromium tab is open. Then this script acts as
// the user in that tab: it enlarges the cylinder with the corner handle, draws
// one arrow onto it, and reloads. Uses the real HOME so the host's archdraw
// MCP process can attach to the session; the session is ended at the end.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/06/real-check.mjs <work dir> [model]
//
// Writes prompt.txt, agent-transcript.jsonl, tool-results.txt, result.json and
// the tab screenshots and exported PNG into <work dir>.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const bin = path.join(repo, 'dist', 'bin.js');
const work = path.resolve(process.argv[2] ?? 'real-check-out');
const model = process.argv[3] ?? 'opus';
const project = path.join(work, 'proj');
fs.mkdirSync(path.join(project, '.git'), { recursive: true });

function cli(args) {
  const result = spawnSync(process.execPath, [bin, ...args], { cwd: project, encoding: 'utf-8' });
  if (result.status !== 0) throw new Error(`${args.join(' ')} failed: ${result.stderr}`);
  return JSON.parse(result.stdout);
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const lineOf = (els, id) => els.filter(el => el.customData?.archdraw?.decorationOf === id);
const labelOf = (els, id) => els.find(el => el.type === 'text' && el.containerId === id);
const capHeight = line => {
  const ys = line.points.slice(0, 33).map(p => p[1]);
  return +(Math.max(...ys) - Math.min(...ys)).toFixed(2);
};
const lineBox = line => {
  const xs = line.points.map(p => line.x + p[0]), ys = line.points.map(p => line.y + p[1]);
  return { x: +Math.min(...xs).toFixed(1), y: +Math.min(...ys).toFixed(1), w: +(Math.max(...xs) - Math.min(...xs)).toFixed(1), h: +(Math.max(...ys) - Math.min(...ys)).toFixed(1) };
};

function cylinderState(els) {
  const body = els.find(el => el.customData?.archdraw?.part === 'cylinder');
  if (!body) return null;
  const lines = lineOf(els, body.id);
  const label = labelOf(els, body.id);
  return {
    id: body.id,
    body: { x: body.x, y: body.y, width: body.width, height: body.height },
    lines: lines.map(l => ({ id: l.id, locked: l.locked, box: lineBox(l), cap: capHeight(l) })),
    label: label ? { text: label.text, fontSize: label.fontSize } : body.label ?? null,
    arrows: els.filter(el => el.type === 'arrow').map(a => ({
      id: a.id,
      start: a.startBinding?.elementId ?? a.start?.id ?? null,
      end: a.endBinding?.elementId ?? a.end?.id ?? null
    }))
  };
}

const { session: key, url } = cli(['session', 'start', '--project', project]);
const scene = async () => (await (await fetch(`${url}/api/elements`)).json()).elements;
let browser;
const result = { key, model, steps: {} };
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1800, height: 1100 } });
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  const ready = async () => {
    await syncButton.waitFor({ state: 'visible', timeout: 60000 });
    while (!(await syncButton.isEnabled())) await page.waitForTimeout(200);
    await page.waitForTimeout(1000);
  };
  await page.goto(url);
  await ready();

  // 1. The agent draws.
  const prompt = [
    `archdraw 캔버스 세션 ${key}에 session_attach로 붙어. 새 세션은 만들지 마. 브라우저 탭은 이미 열려 있어.`,
    '"order-api가 orders DB에 쓰고 billing이 읽는다"를 그려 줘. orders DB는 원통으로 그려.',
    '다 그리면 get_canvas_screenshot으로 캔버스를 보고 끝내.'
  ].join(' ');
  fs.writeFileSync(path.join(work, 'prompt.txt'), prompt + '\n');
  const transcriptFile = path.join(work, 'agent-transcript.jsonl');
  const transcript = fs.openSync(transcriptFile, 'w');
  const host = spawn('claude', [
    '-p', prompt,
    '--model', model,
    '--output-format', 'stream-json', '--verbose',
    '--allowedTools', 'mcp__plugin_excalidraw-architect_archdraw'
  ], { cwd: project, env: { ...process.env, ARCHDRAW_BIN: bin }, stdio: ['ignore', transcript, 'inherit'] });
  result.hostExit = await new Promise(resolve => host.on('close', resolve));

  // Tool calls and their text results, in order.
  const calls = new Map();
  const toolLog = [];
  for (const line of fs.readFileSync(transcriptFile, 'utf-8').split('\n').filter(Boolean)) {
    const msg = JSON.parse(line);
    for (const part of msg.message?.content ?? []) {
      if (part.type === 'tool_use') calls.set(part.id, part);
      if (part.type === 'tool_result') {
        const call = calls.get(part.tool_use_id);
        const text = (Array.isArray(part.content) ? part.content : [{ type: 'text', text: String(part.content) }])
          .map(c => (c.type === 'text' ? c.text : `[${c.type}]`)).join('\n');
        toolLog.push(`### ${call?.name} ${JSON.stringify(call?.input)}\n${text}\n`);
      }
    }
    if (msg.type === 'result') result.finalAnswer = msg.result;
  }
  fs.writeFileSync(path.join(work, 'tool-results.txt'), toolLog.join('\n'));
  result.toolCalls = [...calls.values()].map(c => c.name.replace('mcp__plugin_excalidraw-architect_archdraw__', ''));

  // 2. The user's tab: a fresh view (scroll 0, zoom 1), then one sync so the
  // server holds the sizes the tab drew.
  await page.reload();
  await ready();
  await syncButton.click();
  await sleep(1500);
  const drawn = cylinderState(await scene());
  result.steps.afterAgent = drawn;
  await page.screenshot({ path: path.join(work, 'tab-1-agent.png') });
  if (!drawn) throw new Error('the agent drew no cylinder part');

  const origin = await page.locator('.excalidraw').boundingBox();
  const at = (x, y) => ({ x: origin.x + x, y: origin.y + y });
  const { body } = drawn;

  // 3. Enlarge with the bottom-right handle: +80 wide, +160 high, which keeps
  // the cylinder clear of a box one cell to its right.
  const centre = at(body.x + body.width / 2, body.y + body.height / 2);
  await page.mouse.click(centre.x, centre.y);
  const handle = at(body.x + body.width + 8, body.y + body.height + 8);
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x + 80, handle.y + 160, { steps: 12 });
  await page.mouse.up();
  await sleep(2500);
  await page.mouse.click(at(1300, 800).x, at(1300, 800).y); // empty canvas, clear of the help button
  const resized = cylinderState(await scene());
  result.steps.afterResize = resized;
  await page.screenshot({ path: path.join(work, 'tab-2-resized.png') });

  // 4. Draw one arrow from empty canvas below the cylinder up to its bottom
  // edge. (The arrow tool opens a style panel on the left; start clear of it.)
  const b = resized.body;
  const from = at(b.x + b.width / 2, b.y + b.height + 180);
  const to = at(b.x + b.width / 2, b.y + b.height + 6);
  await page.keyboard.press('a');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  await page.screenshot({ path: path.join(work, 'tab-2b-user-arrow.png') });
  await page.keyboard.press('Escape');
  await sleep(2500);
  result.steps.afterUserArrow = cylinderState(await scene());

  // 5. Reload, then export a PNG through the tab.
  await page.reload();
  await ready();
  await page.screenshot({ path: path.join(work, 'tab-3-reloaded.png') });
  result.steps.afterReload = cylinderState(await scene());
  const exported = await (await fetch(`${url}/api/export/image`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'png', background: true })
  })).json();
  if (exported.data) fs.writeFileSync(path.join(work, 'export.png'), Buffer.from(exported.data, 'base64'));
  result.exported = exported.data ? 'export.png' : exported;
} catch (error) {
  result.error = error.stack;
} finally {
  fs.writeFileSync(path.join(work, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser?.close();
  spawnSync(process.execPath, [bin, 'session', 'end', key], { cwd: project });
}
