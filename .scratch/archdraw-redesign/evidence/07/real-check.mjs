#!/usr/bin/env node
// Task 07 real check. A Claude Code host started with ARCHDRAW_BIN pointing at
// this checkout's build draws a change diagram with a RISK badge while a real
// Chromium tab is open. Then this script acts as the user in that tab: it
// deletes the badge. The pass condition is that RISK leaves the legend after
// the tab syncs. Uses the real HOME so the host's archdraw MCP process can
// attach to the session; the session is ended at the end.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/07/real-check.mjs <work dir> [model]
//
// Writes prompt.txt, agent-transcript.jsonl, tool-results.txt, result.json,
// the tab screenshots and the drawing's PNG before and after into <work dir>.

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
const legendOf = el => el.customData?.archdraw?.legendOf;
const wordsOf = el => el.originalText ?? el.text ?? el.label?.text ?? '';
const labelOf = (els, id) => els.find(el => el.type === 'text' && el.containerId === id);

// Each frame's legend as the server holds it: the marks it lists, where its
// line sits against the drawing's lowest edge, and whether it is all locked.
function legends(els) {
  const out = {};
  for (const frame of els.filter(el => el.type === 'frame')) {
    const own = els.filter(el => legendOf(el) === frame.id);
    const rule = own.find(el => el.id === `${frame.id}~legend`);
    const rest = els.filter(el => el.frameId === frame.id && !legendOf(el) && !(el.type === 'text' && el.containerId));
    const bottom = Math.max(...rest.map(el => Array.isArray(el.points) && el.points.length
      ? el.y + Math.max(...el.points.map(p => p[1]))
      : el.y + (el.height ?? 0)));
    out[frame.id] = {
      name: frame.name,
      frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
      entries: own.filter(el => el.type === 'text' && !el.id.endsWith('~sample')).sort((a, b) => a.y - b.y || a.x - b.x)
        .map(el => `${el.id.slice(`${frame.id}~legend~`.length)}: ${el.text}`),
      elements: own.length,
      allLocked: own.every(el => el.locked === true),
      ruleY: rule?.y ?? null,
      drawingBottom: Math.round(bottom),
      insideFrame: own.every(el => el.y + (el.height ?? 0) <= frame.y + frame.height)
    };
  }
  return out;
}

// The badges the agent drew: a box whose label is `RISK · X` and the like.
function badges(els) {
  return els.filter(el => el.type === 'rectangle').flatMap(el => {
    const words = labelOf(els, el.id)?.originalText ?? el.label?.text ?? '';
    return /^(AGENT|RISK|DEFECT)( · \S+)?$/.test(words.trim()) ? [{ id: el.id, words: words.trim(), x: el.x, y: el.y, width: el.width, height: el.height, groupIds: el.groupIds ?? [], frameId: el.frameId }] : [];
  });
}

const { session: key, url } = cli(['session', 'start', '--project', project]);
const scene = async () => (await (await fetch(`${url}/api/elements`)).json()).elements;
async function exportFrame(frame, file) {
  const exported = await (await fetch(`${url}/api/export/image`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'png', background: true, frame })
  })).json();
  if (exported.data) fs.writeFileSync(path.join(work, file), Buffer.from(exported.data, 'base64'));
  return exported.data ? file : exported;
}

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
    '"order-api가 결제를 직접 billing에 보내던 것을, 새 payment-gateway 서비스를 거쳐 보내도록 바꾼다"를 변경 그림으로 그려 줘.',
    '그림은 frame 하나 안에 그리고, 결제 경로에 RISK 배지를 하나 붙여.',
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
  // Did the agent draw a legend of its own?
  result.agentDrewLegend = [...calls.values()].some(c => /legend|범례/i.test(JSON.stringify(c.input ?? {})));

  // 2. The user's tab: a fresh view (scroll 0, zoom 1), then one sync so the
  // server holds the drawing in the tab's form.
  await page.reload();
  await ready();
  await syncButton.click();
  await sleep(2000);
  let els = await scene();
  result.steps.afterAgent = { legends: legends(els), badges: badges(els) };
  await page.screenshot({ path: path.join(work, 'tab-1-agent.png') });
  const risk = badges(els).find(b => b.words.startsWith('RISK'));
  if (!risk) throw new Error('the agent drew no RISK badge');
  if (!risk.frameId) throw new Error('the RISK badge is in no frame');
  result.steps.afterAgent.png = await exportFrame(risk.frameId, 'before.png');

  // 3. The user deletes the badge. It shares a group with the element it
  // marks, so a click selects both: ungroup first, then select the badge
  // alone and delete it.
  const origin = await page.locator('.excalidraw').boundingBox();
  const at = (x, y) => ({ x: origin.x + x, y: origin.y + y });
  const centre = at(risk.x + risk.width / 2, risk.y + risk.height / 2);
  await page.mouse.click(centre.x, centre.y);
  if (risk.groupIds.length > 0) {
    await page.keyboard.press('ControlOrMeta+Shift+G');
    await page.mouse.click(at(1700, 1000).x, at(1700, 1000).y);
    await page.mouse.click(centre.x, centre.y);
  }
  await page.keyboard.press('Delete');
  await page.mouse.click(at(1700, 1000).x, at(1700, 1000).y);
  await sleep(3000);
  els = await scene();
  const marked = result.steps.afterAgent.badges;
  result.steps.afterDelete = {
    legends: legends(els),
    badges: badges(els),
    badgeGone: !els.some(el => el.id === risk.id),
    // The element the badge marked stays: every other element of the drawing is still there.
    elementsLeft: els.filter(el => el.frameId === risk.frameId && !legendOf(el)).length,
    markedBefore: marked.length
  };
  await page.screenshot({ path: path.join(work, 'tab-2-deleted.png') });
  result.steps.afterDelete.png = await exportFrame(risk.frameId, 'after.png');

  const before = result.steps.afterAgent.legends[risk.frameId]?.entries ?? [];
  const after = result.steps.afterDelete.legends[risk.frameId]?.entries ?? [];
  result.pass = before.some(e => e.startsWith('risk')) && !after.some(e => e.startsWith('risk')) && result.steps.afterDelete.badgeGone;
} catch (error) {
  result.error = error.stack;
} finally {
  fs.writeFileSync(path.join(work, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser?.close();
  spawnSync(process.execPath, [bin, 'session', 'end', key], { cwd: project });
}
