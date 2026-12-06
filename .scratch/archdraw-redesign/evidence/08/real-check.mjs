#!/usr/bin/env node
// Task 08 real check, Claude Code part (scenarios 1-3). The host loads this
// branch's plugin folder with --plugin-dir and a session-only --settings that
// turns the installed copy off, so only one archdraw skill is there. The
// prompts never name the skill. When the agent opens a canvas session by
// itself, this script opens a headless Chromium tab on it at once, as a user
// would, so screenshots work.
//
//   node real-check.mjs <work dir> <build dir> <plugin dir> <project dir> [model]
//
// <build dir> holds the dist/bin.js the shim runs (ARCHDRAW_BIN). Writes one
// folder per scenario into <work dir>: prompt.txt, transcript.jsonl,
// summary.json, and for a drawing scene.json, layout.json, tab.png and the
// drawing's PNG.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const [work, buildDir, pluginDir, project, model = 'opus'] = process.argv.slice(2).map((a, i) => (i < 4 ? path.resolve(a) : a));
const bin = path.join(buildDir, 'dist', 'bin.js');
fs.mkdirSync(work, { recursive: true });

const SETTINGS = JSON.stringify({ enabledPlugins: { 'excalidraw-architect@excalidraw-architect': false } });
const TOOLS = [
  'Read', 'Grep', 'Glob', 'LS', 'Skill', 'ToolSearch',
  'Bash(git log:*)', 'Bash(ls:*)', 'Bash(cat:*)',
  'mcp__plugin_excalidraw-architect_archdraw'
].join(',');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const sessions = () => {
  const r = spawnSync(process.execPath, [bin, 'session', 'list'], { cwd: project, encoding: 'utf-8' });
  try { return JSON.parse(r.stdout); } catch { return []; }
};
const known = new Set(sessions().map(s => s.session));

let browser;
const tabs = new Map();
async function openTab(s) {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1100 } });
  await page.goto(s.url);
  tabs.set(s.session, page);
  return page;
}

// Runs one host turn. While it runs, any new canvas session gets a tab.
async function turn(name, prompt, resume) {
  const dir = path.join(work, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'prompt.txt'), prompt + '\n');
  const out = fs.openSync(path.join(dir, 'transcript.jsonl'), 'w');
  const args = [
    '-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose',
    '--plugin-dir', pluginDir, '--settings', SETTINGS, '--allowedTools', TOOLS,
    ...(resume ? ['--resume', resume] : [])
  ];
  const host = spawn('claude', args, { cwd: project, env: { ...process.env, ARCHDRAW_BIN: bin }, stdio: ['ignore', out, 'pipe'] });
  let stderr = '';
  host.stderr.on('data', d => { stderr += d; });
  let done = false;
  const exit = new Promise(resolve => host.on('close', code => { done = true; resolve(code); }));
  const opened = [];
  const timer = setTimeout(() => host.kill('SIGTERM'), 20 * 60 * 1000);
  while (!done) {
    for (const s of sessions()) {
      if (!known.has(s.session) && !tabs.has(s.session)) {
        known.add(s.session);
        opened.push({ ...s, openedAt: new Date().toISOString() });
        await openTab(s);
      }
    }
    await sleep(500);
  }
  clearTimeout(timer);
  const code = await exit;
  fs.writeFileSync(path.join(dir, 'stderr.txt'), stderr);
  return { dir, code, opened, ...readTranscript(path.join(dir, 'transcript.jsonl')) };
}

function readTranscript(file) {
  const calls = new Map();
  const results = [];
  let init = null;
  let sessionId = null;
  let final = null;
  const texts = [];
  for (const line of fs.readFileSync(file, 'utf-8').split('\n').filter(Boolean)) {
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.type === 'system' && msg.subtype === 'init') {
      // Only the archdraw entries: the rest is the user's plugin inventory.
      init = {
        plugins: (msg.plugins ?? []).filter(p => p.name.includes('excalidraw')),
        skills: (msg.skills ?? []).filter(k => k.includes('archdraw')),
        mcp_servers: (msg.mcp_servers ?? []).filter(m => m.name.includes('archdraw')),
        model: msg.model
      };
      sessionId = msg.session_id;
    }
    for (const part of msg.message?.content ?? []) {
      if (part.type === 'tool_use') calls.set(part.id, { name: part.name, input: part.input });
      if (part.type === 'text' && msg.type === 'assistant') texts.push(part.text);
      if (part.type === 'tool_result') {
        const call = calls.get(part.tool_use_id);
        const text = (Array.isArray(part.content) ? part.content : [{ type: 'text', text: String(part.content) }])
          .map(c => (c.type === 'text' ? c.text : `[${c.type}]`)).join('\n');
        results.push({ name: call?.name, input: call?.input, text });
      }
    }
    if (msg.type === 'result') { final = msg.result; sessionId = msg.session_id ?? sessionId; }
  }
  const skillCalls = results.filter(r => r.name === 'Skill');
  return {
    sessionId,
    init,
    finalAnswer: final,
    assistantTexts: texts,
    toolCalls: [...calls.values()].map(c => c.name),
    skillCalls: skillCalls.map(r => ({ input: r.input, firstLines: r.text.split('\n').slice(0, 3).join('\n') })),
    toolResults: results
  };
}

async function saveDrawing(dir, s) {
  const els = (await (await fetch(`${s.url}/api/elements`)).json()).elements;
  fs.writeFileSync(path.join(dir, 'scene.json'), JSON.stringify(els, null, 2));
  const { layoutProblemsFor } = await import(pathToFileURL(path.join(buildDir, 'dist', 'core', 'layout-check.js')).href);
  const store = new Map(els.map(el => [el.id, el]));
  const problems = layoutProblemsFor(els.map(el => el.id), store);
  fs.writeFileSync(path.join(dir, 'layout.json'), JSON.stringify(problems, null, 2));
  const frames = els.filter(el => el.type === 'frame');
  const legendOf = el => el.customData?.archdraw?.legendOf;
  const summary = frames.map(frame => {
    const own = els.filter(el => el.frameId === frame.id);
    const label = el => els.find(t => t.type === 'text' && t.containerId === el.id)?.text ?? el.text ?? '';
    return {
      id: frame.id,
      name: frame.name,
      legend: own.filter(el => legendOf(el) && el.type === 'text').map(el => el.text),
      freeText: own.filter(el => el.type === 'text' && !el.containerId && !legendOf(el)).map(el => el.text),
      ellipses: own.filter(el => el.type === 'ellipse').map(label),
      cylinders: own.filter(el => el.customData?.archdraw?.part === 'cylinder' || el.part === 'cylinder').map(label),
      queues: own.filter(el => el.customData?.archdraw?.part === 'queue' || el.part === 'queue').map(label),
      external: own.filter(el => el.type === 'rectangle' && el.backgroundColor === '#e9ecef').map(label),
      groups: own.filter(el => el.type === 'rectangle' && el.backgroundColor === '#f1f3f5').map(el => ({ id: el.id, w: el.width, h: el.height })),
      boxes: own.filter(el => ['rectangle', 'ellipse', 'diamond'].includes(el.type) && !legendOf(el)).length,
      arrows: own.filter(el => el.type === 'arrow').map(label)
    };
  });
  const page = tabs.get(s.session);
  if (page) {
    await page.reload();
    await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(dir, 'tab.png') });
  }
  for (const frame of frames) {
    const exported = await (await fetch(`${s.url}/api/export/image`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'png', background: true, frame: frame.id })
    })).json();
    if (exported.data) fs.writeFileSync(path.join(dir, `frame-${frame.id}.png`), Buffer.from(exported.data, 'base64'));
  }
  return { frames: summary, layoutProblems: problems };
}

const report = { model, project, pluginDir, buildDir, startedAt: new Date().toISOString(), scenarios: {} };
const strip = r => { const { toolResults, ...rest } = r; return rest; };
try {
  browser = await chromium.launch();

  const s1 = await turn('s1-explain', '이 레포에서 MCP 프로세스와 캔버스 서버가 어떻게 나뉘어 있는지 설명해 줘');
  report.scenarios.s1 = strip(s1);

  const s2 = await turn('s2-draw', '그려 줘', s1.sessionId);
  report.scenarios.s2 = strip(s2);
  if (s2.opened.length > 0) report.scenarios.s2.drawing = await saveDrawing(s2.dir, s2.opened[s2.opened.length - 1]);

  const s3 = await turn('s3-port', '캔버스 서버의 기본 포트가 뭐야?');
  report.scenarios.s3 = strip(s3);
} catch (error) {
  report.error = error.stack;
} finally {
  report.endedAt = new Date().toISOString();
  fs.writeFileSync(path.join(work, 'summary.json'), JSON.stringify(report, null, 2));
  await browser?.close();
  for (const s of sessions()) {
    if (!(report.scenarios.s1?.opened ?? []).concat(report.scenarios.s2?.opened ?? [], report.scenarios.s3?.opened ?? []).some(o => o.session === s.session)) continue;
    spawnSync(process.execPath, [bin, 'session', 'end', s.session], { cwd: project });
  }
  console.log(JSON.stringify({ s1: report.scenarios.s1?.finalAnswer, s2: report.scenarios.s2?.finalAnswer, s3: report.scenarios.s3?.finalAnswer, error: report.error }, null, 2));
}
