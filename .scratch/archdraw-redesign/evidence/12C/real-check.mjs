#!/usr/bin/env node
// Task 12C real check. A Claude Code host that loads this checkout's plugin
// (--plugin-dir, the installed copy turned off) and this checkout's build
// (ARCHDRAW_BIN) draws, in a real Chromium tab, an overview of order and
// payment told apart by fill, a zoom-in on payment that keeps the meanings,
// and a drawing with no change. The payment box carries a change badge and a
// RISK badge. Then this script acts as the user in that tab and deletes the
// last box of one fill, and as the agent through the CLI changes what a fill
// means and recolours a box. It records each drawing's legend, the fills its
// shapes have, where the badges sit, the colour of every label and the layout
// problems after each step, and exports each drawing as PNG.
//
// The canvas session is a new one with its own port and project folder; the
// host attaches to it by key. HOME is the real one so the host's MCP process
// finds the session. The session is ended at the end, and the host's session
// record is moved into <work dir>.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/12C/real-check.mjs <work dir> [model]

import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const bin = path.join(repo, 'dist', 'bin.js');
const pluginDir = path.join(repo, 'plugin');
const { findLayoutProblems } = await import(pathToFileURL(path.join(repo, 'dist/core/layout-check.js')).href);
const work = path.resolve(process.argv[2] ?? 'real-check-out');
const model = process.argv[3] ?? 'opus';
const project = path.join(work, 'proj');
fs.mkdirSync(path.join(project, '.git'), { recursive: true });

const INK = '#1e1e1e';
const CHANGE = ['NEW', 'CHANGED', 'REMOVED'];
const JUDGMENT = ['AGENT', 'RISK', 'DEFECT'];
const TOOL = 'mcp__plugin_excalidraw-architect_archdraw__';

function cli(args) {
  const result = spawnSync(process.execPath, [bin, ...args], { cwd: project, encoding: 'utf-8' });
  if (result.status !== 0) throw new Error(`${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout.trim() ? JSON.parse(result.stdout) : {};
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const legendOf = el => el.customData?.archdraw?.legendOf;
const labelOf = (els, id) => els.find(el => el.type === 'text' && el.containerId === id && !el.isDeleted);
const wordsOf = (els, el) => (labelOf(els, el.id)?.originalText ?? el.label?.text ?? el.originalText ?? el.text ?? '').trim();
const fillOf = el => (el.customData?.archdraw?.part === 'cylinder' ? el.customData.archdraw.backgroundColor ?? '#ffffff' : el.backgroundColor)?.toLowerCase();
const isShape = el => ['rectangle', 'ellipse', 'diamond'].includes(el.type) && !legendOf(el) && !el.isDeleted;

// Each drawing: what its frame says the fills mean, the fills its shapes
// have, and what its legend lists.
function drawings(els) {
  const out = {};
  for (const frame of els.filter(el => el.type === 'frame' && !el.isDeleted)) {
    const own = els.filter(el => legendOf(el) === frame.id);
    const shapes = els.filter(el => el.frameId === frame.id && isShape(el));
    const badges = new Set(shapes.filter(el => [...CHANGE, ...JUDGMENT].includes(wordsOf(els, el))).map(el => el.id));
    const fills = {};
    for (const el of shapes) if (!badges.has(el.id)) fills[fillOf(el)] = (fills[fillOf(el)] ?? 0) + 1;
    // Stored as [fill, words] pairs in legend order; shown here as a map.
    const stored = frame.customData?.archdraw?.colors;
    const colors = Array.isArray(stored) ? Object.fromEntries(stored) : stored ?? null;
    const entries = own.filter(el => el.type === 'text').sort((a, b) => a.y - b.y || a.x - b.x)
      .map(el => ({ kind: el.id.slice(`${frame.id}~legend~`.length), words: el.text }));
    const fillEntries = entries.filter(e => e.kind.startsWith('fill-')).map(e => `#${e.kind.slice(5)}`);
    const named = Object.keys(colors ?? {}).filter(color => fills[color]);
    out[frame.id] = {
      name: frame.name,
      colors,
      fills,
      entries: entries.map(e => `${e.kind}: ${e.words}`),
      // The legend lists exactly the named fills a shape has, in the frame's order, with the frame's words.
      fillsMatch: JSON.stringify(fillEntries) === JSON.stringify(named) &&
        entries.filter(e => e.kind.startsWith('fill-')).every(e => colors?.[`#${e.kind.slice(5)}`] === e.words),
      legendLocked: own.every(el => el.locked === true)
    };
  }
  return out;
}

// The same fill means the same in every drawing that names it.
function meaningsAgree(ds) {
  const seen = {};
  const clashes = [];
  for (const d of Object.values(ds)) {
    for (const [color, words] of Object.entries(d.colors ?? {})) {
      if (seen[color] !== undefined && seen[color] !== words) clashes.push(`${color}: ${seen[color]} / ${words}`);
      seen[color] ??= words;
    }
  }
  return clashes;
}

// Each badge, which box it marks and which corner it sits on.
function badges(els) {
  const shapes = els.filter(isShape);
  return shapes.flatMap(b => {
    const word = wordsOf(els, b);
    if (![...CHANGE, ...JUDGMENT].includes(word)) return [];
    const near = (a, c) => Math.abs(a - c) <= 2;
    const box = shapes.find(el => el !== b && ![...CHANGE, ...JUDGMENT].includes(wordsOf(els, el)) &&
      near(b.y + b.height, el.y) && (near(b.x, el.x) || near(b.x + b.width, el.x + el.width)));
    const corner = !box ? 'none' : near(b.x, box.x) ? 'top-left' : 'top-right';
    return [{ word, kind: CHANGE.includes(word) ? 'change' : 'judgment', id: b.id, box: box ? wordsOf(els, box).split('\n')[0] : null, corner,
      size: `${b.width}x${b.height}`, stroke: b.strokeColor, fill: b.backgroundColor, grouped: !!box && (b.groupIds ?? []).some(g => (box.groupIds ?? []).includes(g)) }];
  });
}

// Every label whose text is not black: a badge's, an arrow's, a box's.
function colouredLabels(els) {
  return els.filter(el => el.type === 'text' && el.containerId && !el.isDeleted && el.strokeColor !== INK)
    .map(el => `${el.containerId}: ${el.strokeColor} "${(el.originalText ?? el.text).split('\n')[0]}"`);
}

const { session: key, url } = cli(['session', 'start', '--project', project]);
const scene = async () => (await (await fetch(`${url}/api/elements`)).json()).elements;
async function exportFrame(frame, file) {
  const exported = await (await fetch(`${url}/api/export/image`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'png', background: true, frame })
  })).json();
  if (exported.data) fs.writeFileSync(path.join(work, file), Buffer.from(exported.data, 'base64'));
  return exported.data ? file : exported.error;
}
const viewport = body => fetch(`${url}/api/viewport`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function snapshot(els) {
  const ds = drawings(els);
  return {
    drawings: ds,
    meaningClashes: meaningsAgree(ds),
    badges: badges(els),
    colouredLabels: colouredLabels(els),
    layoutProblems: findLayoutProblems(els.filter(el => !el.isDeleted)).map(p => JSON.stringify(p))
  };
}

const sessionId = randomUUID();
function takeSessionRecord() {
  const projects = path.join(os.homedir(), '.claude', 'projects');
  for (const slug of fs.readdirSync(projects)) {
    const file = path.join(projects, slug, `${sessionId}.jsonl`);
    if (!fs.existsSync(file)) continue;
    fs.copyFileSync(file, path.join(work, 'session.jsonl'));
    fs.rmSync(file);
    fs.rmSync(path.join(projects, slug, sessionId), { recursive: true, force: true });
    return true;
  }
  return false;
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
  const shot = async file => {
    await viewport({ scrollToContent: true, viewportZoomFactor: 1 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(work, file) });
  };
  await page.goto(url);
  await ready();

  // 1. The agent draws.
  const prompt = [
    `/excalidraw-architect:archdraw archdraw 캔버스 세션 ${key}에 session_attach로 붙어서 그려. 새 세션은 만들지 마. 브라우저 탭은 이미 열려 있어.`,
    '이 폴더에는 코드가 없어. 아래 설명을 사실로 보고 그려.',
    '주문과 결제의 책임 경계를 보고 싶어. 주문 영역과 결제 영역을 색으로 구분해서 그림 세 장을 그려 줘.',
    '1) 전체 그림: 고객이 주문 API를 부르고, 주문 API는 주문 DB에 쓰고 결제 API에 결제를 요청한다. 결제 API는 결제 DB에 쓰고 PG사에 승인을 요청한다.',
    '이번 변경에서 결제 API가 수정됐고(멱등 키 추가), 결제 API → PG사 승인 요청은 새로 추가됐다. 결제 API는 되돌리기 어려운 결제 경로라서 위험 표시도 붙여.',
    '2) 결제 영역 확대 그림: 결제 API → 결제 승인 워커 → PG사, 워커는 결제 DB에 쓴다. 전체 그림과 같은 색의 뜻을 유지하고, 결제 API의 수정 표시와 위험 표시도 같이 둬.',
    '3) 변경이 없는 그림: 지금의 배송 조회 구조(주문 API → 배송 API → 배송 DB). 주문과 배송을 색으로 구분해.',
    '다 그리면 get_canvas_screenshot으로 캔버스를 보고 끝내.'
  ].join('\n');
  fs.writeFileSync(path.join(work, 'prompt.txt'), prompt + '\n');
  const transcriptFile = path.join(work, 'agent-transcript.jsonl');
  const transcript = fs.openSync(transcriptFile, 'w');
  const settings = JSON.stringify({ enabledPlugins: { 'excalidraw-architect@excalidraw-architect': false } });
  const allowed = [`${TOOL}*`, 'ListMcpResourcesTool', 'ReadMcpResourceTool', 'Read', 'Skill', 'ToolSearch'];
  const disallowed = [`${TOOL}session_start`, `${TOOL}session_end`, 'Write', 'Edit', 'NotebookEdit', 'Bash', 'WebFetch', 'WebSearch', 'Agent'];
  const t0 = Date.now();
  const host = spawn('claude', [
    '-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose', '--session-id', sessionId,
    '--plugin-dir', pluginDir, '--settings', settings, '--permission-mode', 'dontAsk',
    '--allowedTools', allowed.join(','), '--disallowedTools', disallowed.join(',')
  ], { cwd: project, env: { ...process.env, ARCHDRAW_BIN: bin }, stdio: ['ignore', transcript, 'inherit'] });
  const killer = setTimeout(() => host.kill('SIGTERM'), 25 * 60 * 1000);
  result.hostExit = await new Promise(resolve => host.on('close', resolve));
  clearTimeout(killer);
  result.hostSeconds = Math.round((Date.now() - t0) / 1000);

  const calls = new Map();
  const toolLog = [];
  for (const line of fs.readFileSync(transcriptFile, 'utf-8').split('\n').filter(Boolean)) {
    const msg = JSON.parse(line);
    if (msg.type === 'system' && msg.subtype === 'init') result.hostModel = msg.model;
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
  const inputs = [...calls.values()];
  result.toolCalls = inputs.map(c => c.name.replace(TOOL, ''));
  result.readGuide = inputs.some(c => JSON.stringify(c.input ?? {}).includes('guide://canvas'));
  result.agentGaveColors = inputs.some(c => /"colors"/.test(JSON.stringify(c.input ?? {})));
  result.agentDrewLegend = inputs.some(c => /legend|범례/i.test(JSON.stringify(c.input ?? {})));

  // 2. The user's tab: a fresh view, then one sync so the server holds the
  // drawings in the tab's form.
  await page.reload();
  await ready();
  await syncButton.click();
  await sleep(2500);
  let els = await scene();
  result.steps.afterAgent = snapshot(els);
  await shot('tab-1-agent.png');
  const frames = els.filter(el => el.type === 'frame' && !el.isDeleted);
  result.steps.afterAgent.png = {};
  for (const frame of frames) result.steps.afterAgent.png[frame.id] = await exportFrame(frame.id, `before-${frame.id}.png`);

  // 3. The user deletes, in the tab, the last box of one named fill.
  const ds = result.steps.afterAgent.drawings;
  let target;
  for (const frame of frames) {
    const colors = ds[frame.id].colors ?? {};
    const single = Object.keys(colors).find(color => ds[frame.id].fills[color] === 1);
    if (!single) continue;
    target = els.find(el => el.frameId === frame.id && isShape(el) && fillOf(el) === single &&
      ![...CHANGE, ...JUDGMENT].includes(wordsOf(els, el)));
    if (target) { target = { el: target, color: single, frameId: frame.id }; break; }
  }
  if (target) {
    const { el } = target;
    await viewport({ zoom: 1, offsetX: 600 - el.x, offsetY: 400 - el.y });
    await page.waitForTimeout(800);
    const origin = await page.locator('.excalidraw').boundingBox();
    await page.mouse.click(origin.x + 600 + Math.min(el.width / 2, 30), origin.y + 400 + el.height / 2);
    await page.keyboard.press('Delete');
    await page.mouse.click(origin.x + 1700, origin.y + 1050);
    await sleep(3500);
    els = await scene();
    result.steps.afterDelete = {
      deleted: { id: el.id, words: wordsOf(await scene(), el) || el.label?.text, color: target.color, frameId: target.frameId },
      gone: !els.some(e => e.id === el.id && !e.isDeleted),
      ...snapshot(els)
    };
    result.steps.afterDelete.entryGone = !result.steps.afterDelete.drawings[target.frameId].entries.some(e => e.startsWith(`fill-${target.color.slice(1)}`));
    await shot('tab-2-deleted.png');
    result.steps.afterDelete.png = await exportFrame(target.frameId, `after-delete-${target.frameId}.png`);
  } else {
    result.steps.afterDelete = { skipped: 'no named fill is on exactly one shape' };
  }

  // 4. The agent, through the CLI, renames one meaning and recolours a box.
  const frame = frames.find(f => Object.keys(ds[f.id].colors ?? {}).length >= 2);
  if (frame) {
    const colors = { ...ds[frame.id].colors };
    const [first, second] = Object.keys(colors).filter(color => (result.steps.afterDelete.drawings?.[frame.id] ?? ds[frame.id]).fills[color]);
    if (first && second) {
      colors[first] = `${colors[first]} 영역`;
      cli(['update', frame.id, '--set', JSON.stringify({ colors }), '--session', key]);
      const now = await scene();
      const recolour = now.find(el => el.frameId === frame.id && isShape(el) && fillOf(el) === second && !el.customData?.archdraw?.part &&
        ![...CHANGE, ...JUDGMENT].includes(wordsOf(now, el)));
      if (recolour) cli(['update', recolour.id, '--set', JSON.stringify({ backgroundColor: first }), '--session', key]);
      await sleep(1500);
      await syncButton.click();
      await sleep(2500);
      els = await scene();
      result.steps.afterAgentEdit = { frameId: frame.id, renamed: `${first} → ${colors[first]}`, recoloured: recolour ? `${recolour.id}: ${second} → ${first}` : null, ...snapshot(els) };
      await shot('tab-3-edited.png');
      result.steps.afterAgentEdit.png = await exportFrame(frame.id, `after-edit-${frame.id}.png`);
    }
  }
} catch (error) {
  result.error = error.stack;
} finally {
  fs.writeFileSync(path.join(work, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser?.close();
  spawnSync(process.execPath, [bin, 'session', 'end', key], { cwd: project });
  if (!takeSessionRecord()) console.log('no host session record found');
}
