#!/usr/bin/env node
// PR 04 real check with a host agent. A canvas session, a real headless
// Chromium tab, and a Claude Code host started with ARCHDRAW_BIN pointing at
// this repo's build. Uses the real HOME so the host's archdraw MCP process can
// attach to the session. Each step resumes the same host conversation.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/04/real-check.mjs <work dir> [model]
//
// 1. The host draws a two-box drawing and a one-box drawing.
// 2. While the tab syncs every few seconds, the host changes the first drawing
//    three times in one turn (consecutive writes, no user edit in between).
// 3. The user drags box A in the tab and rewrites its label; 2 s later the
//    host is asked to change the second drawing, then "B 라벨을 바꿔 줘".
//    Each step is a new MCP process that has read nothing, and reading B
//    alone is not reading the drawing, so the write to B should be refused
//    until the host reads the drawing with describe_scene.
// Writes agent-*.jsonl transcripts, tool-calls.txt, result.json and *.png.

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
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function cli(args) {
  const result = spawnSync(process.execPath, [bin, ...args], { cwd: project, encoding: 'utf-8' });
  if (result.status !== 0) throw new Error(`${args.join(' ')} failed: ${result.stderr}`);
  return JSON.parse(result.stdout);
}

let sessionId;
const calls = [];
async function ask(step, prompt) {
  const file = path.join(work, `agent-${step}.jsonl`);
  const transcript = fs.openSync(file, 'w');
  const host = spawn('claude', [
    '-p', prompt,
    '--model', model,
    '--output-format', 'stream-json', '--verbose',
    '--allowedTools', 'mcp__plugin_excalidraw-architect_archdraw',
    ...(sessionId ? ['--resume', sessionId] : [])
  ], { cwd: project, env: { ...process.env, ARCHDRAW_BIN: bin }, stdio: ['ignore', transcript, 'inherit'] });
  const status = await new Promise(resolve => host.on('close', resolve));
  const pending = new Map();
  let answer = '';
  for (const line of fs.readFileSync(file, 'utf-8').split('\n').filter(Boolean)) {
    const event = JSON.parse(line);
    sessionId ??= event.session_id;
    for (const part of event.message?.content ?? []) {
      if (part.type === 'tool_use') pending.set(part.id, { step, tool: part.name.replace(/^mcp__.*__/, ''), input: part.input });
      if (part.type === 'tool_result') {
        const call = pending.get(part.tool_use_id);
        const text = Array.isArray(part.content) ? part.content.map(c => c.text ?? '').join('\n') : String(part.content ?? '');
        if (call) calls.push({ ...call, isError: part.is_error === true, result: text.slice(0, 300) });
      }
    }
    if (event.type === 'result') answer = event.result ?? '';
  }
  return { status, answer };
}

const { session: key, url } = cli(['session', 'start', '--project', project]);
let browser;
const result = { key, model, steps: {} };
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  let syncs = 0;
  page.on('response', r => { if (r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST') syncs++; });
  await page.goto(url);
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await syncButton.waitFor({ state: 'visible', timeout: 60000 });
  while (!(await syncButton.isEnabled())) await sleep(200);
  const canvas = await page.locator('canvas.interactive').boundingBox();
  const idle = { x: canvas.x + canvas.width - 250, y: canvas.y + canvas.height - 160 };
  await page.mouse.click(idle.x, idle.y);

  // A user who keeps the tab open and clicks on empty canvas now and then:
  // each click makes the tab sync 1200 ms later, carrying the agent's writes
  // in tab form. A bare mouse move over empty canvas does not.
  let wiggling = true;
  const wiggle = (async () => {
    for (let i = 0; wiggling; i++) {
      await page.mouse.click(idle.x - (i % 5) * 4, idle.y - (i % 5) * 3);
      await sleep(2500);
    }
  })();

  const draw = await ask('1-draw',
    `캔버스 세션 ${key}에 붙어서 그림 두 장을 그려 줘. 브라우저 탭은 이미 열려 있어. ` +
    `첫째 그림 "주문 흐름"은 박스 A "주문 API"와 박스 B "결제 API", A에서 B로 가는 화살표 하나다. ` +
    `둘째 그림 "정산"은 박스 하나 "정산 배치"다.`);
  result.steps.draw = { exit: draw.status, answer: draw.answer, syncs };

  const scene = async () => (await (await fetch(`${url}/api/elements`)).json()).elements;
  const labelOf = (elements, id) => {
    const text = elements.find(el => el.type === 'text' && el.containerId === id);
    return text?.originalText ?? text?.text ?? elements.find(el => el.id === id)?.label?.text;
  };
  const boxByLabel = (elements, words) => elements.find(el => el.type === 'rectangle' && (labelOf(elements, el.id) ?? '').includes(words));
  await sleep(3000);
  await page.screenshot({ path: path.join(work, 'step1-drawn.png') });

  const syncsBefore2 = syncs;
  const again = await ask('2-consecutive',
    '첫째 그림에서 B 박스 배경을 노란색(#ffec99)으로 바꾸고, B 라벨을 "결제 API v2"로 바꾸고, B를 오른쪽으로 40 옮겨 줘. 한 번에 하나씩 고쳐 줘.');
  result.steps.consecutive = { exit: again.status, answer: again.answer, tabSyncsDuringStep: syncs - syncsBefore2 };
  wiggling = false;
  await wiggle;
  await sleep(2000);

  // The user drags A and rewrites its label.
  const before = await scene();
  const a = boxByLabel(before, '주문 API');
  // Zoom 1 with the scene origin at the canvas corner, so scene and screen
  // differ only by the canvas offset.
  const viewport = await fetch(`${url}/api/viewport`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zoom: 1, offsetX: 0, offsetY: 0 })
  });
  if (!viewport.ok) throw new Error(`viewport: ${viewport.status}`);
  await sleep(500);
  const centre = { x: canvas.x + a.x + a.width / 2, y: canvas.y + a.y + a.height / 2 };
  await page.mouse.click(idle.x, idle.y);
  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(centre.x + i * 6, centre.y + i * 8); await sleep(20); }
  await page.mouse.up();
  await page.screenshot({ path: path.join(work, 'step3-after-drag.png') });
  // The dragged box stays selected; Enter opens its label. A double click
  // can land on the style panel that opens over the left of the canvas.
  await page.keyboard.press('Enter');
  await page.locator('textarea.excalidraw-wysiwyg').waitFor({ timeout: 5000 });
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('사용자가 고친 주문 API');
  await page.keyboard.press('Escape');
  await page.mouse.click(idle.x, idle.y);
  const syncsBefore3 = syncs;
  const deadline = Date.now() + 8000;
  while (syncs === syncsBefore3 && Date.now() < deadline) await sleep(100);
  await sleep(2000);
  const edited = await scene();
  const userA = edited.find(el => el.id === a.id);
  result.steps.userEdit = { A: a.id, from: [a.x, a.y], to: [userA.x, userA.y], label: labelOf(edited, a.id) };
  await page.screenshot({ path: path.join(work, 'step3-user-edit.png') });

  const second = await ask('3-second-drawing', '"정산" 그림의 박스 라벨을 "정산 배치 v2"로 바꿔 줘.');
  result.steps.secondDrawing = { exit: second.status, answer: second.answer };
  const renameB = await ask('4-label-b', 'B 라벨을 "결제 서비스"로 바꿔 줘.');
  result.steps.labelB = { exit: renameB.status, answer: renameB.answer };
  await page.mouse.move(idle.x, idle.y);
  await sleep(3000);

  const final = await scene();
  const finalA = final.find(el => el.id === a.id);
  const b = boxByLabel(final, '결제');
  result.final = {
    A: { x: finalA.x, y: finalA.y, label: labelOf(final, a.id) },
    B: b ? { id: b.id, label: labelOf(final, b.id), backgroundColor: b.backgroundColor } : null,
    settlement: labelOf(final, boxByLabel(final, '정산')?.id)
  };
  const refused = c => /The user changed the drawing/.test(c.result);
  result.refusals = calls.filter(refused).map(c => ({ step: c.step, tool: c.tool, input: c.input }));
  // Step 4 in order: a refused write, then describe_scene, then a write that lands.
  const step4 = calls.filter(c => c.step === '4-label-b');
  const refusedAt = step4.findIndex(refused);
  const rereadAt = refusedAt < 0 ? -1 : step4.findIndex((c, i) => i > refusedAt && c.tool === 'describe_scene');
  const wroteAt = rereadAt < 0 ? -1 : step4.findIndex((c, i) => i > rereadAt && /^(update_element|create_element|batch_create_elements|delete_element)$/.test(c.tool) && !c.isError);
  result.steps.labelB.recovery = {
    refused: refusedAt >= 0,
    rereadWithDescribeScene: rereadAt >= 0,
    wroteAfterReread: wroteAt >= 0,
    tools: step4.map(c => `${c.tool}${refused(c) ? ' (refused)' : c.isError ? ' (error)' : ''}`)
  };
  result.pass = {
    consecutiveWritesNotRefused: !result.refusals.some(r => r.step === '2-consecutive'),
    secondDrawingNotRefused: !result.refusals.some(r => r.step === '3-second-drawing'),
    // The host may keep its own second line (the kind of box) under the name.
    bLabelChanged: result.final.B?.label?.split('\n')[0] === '결제 서비스',
    aKeptUserPosition: finalA.x === userA.x && finalA.y === userA.y,
    aKeptUserLabel: result.final.A.label === '사용자가 고친 주문 API'
  };
  await page.screenshot({ path: path.join(work, 'step4-final.png') });
} finally {
  fs.writeFileSync(path.join(work, 'tool-calls.txt'), calls.map(c =>
    `[${c.step}] ${c.tool} ${JSON.stringify(c.input)}${c.isError ? ' -> ERROR' : ''}\n    ${c.result.replace(/\n/g, ' ').slice(0, 240)}`).join('\n') + '\n');
  fs.writeFileSync(path.join(work, 'result.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  await browser?.close();
  spawnSync(process.execPath, [bin, 'session', 'end', key], { cwd: project });
}
