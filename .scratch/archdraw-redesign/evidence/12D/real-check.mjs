#!/usr/bin/env node
// Task 12D real check in Claude Code. One prompt, one turn, on the throwaway
// repository fixture.mjs builds. The host loads the given plugin folder with
// --plugin-dir and a session-only --settings that turns the installed copy
// off. When the agent opens a canvas session, this script opens a headless
// Chromium tab on it, as a user would. When the turn ends it saves the scene,
// a tab screenshot, one image per frame, and a summary that names every
// template and guide the agent read and their size in bytes.
//
//   node real-check.mjs <work dir> <build dir> <plugin dir> <project dir> <prompt id> [model]
//   node real-check.mjs --reread <work dir> <build dir> <plugin dir>
//
// <build dir> holds the dist/bin.js the shim runs (ARCHDRAW_BIN) and the
// docs/canvas-guide.md that server hands out. <project dir> is the host's
// working folder: a fresh fixture.mjs repository.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const PROMPTS = {
  // One kind each, named in the request, so the run reads one template.
  structure: '환불 요청이 어떤 구성요소를 거쳐 처리되는지 시스템 구조 그림으로 그려 줘',
  sequence: '환불 요청 한 건이 접수부터 정산 알림까지 어떤 순서로 처리되는지 시퀀스 그림으로 그려 줘',
  orders: '주문 생성과 취소에 어떤 구성요소들이 관여하는지 시스템 구조 그림으로 그려 줘',
  cancel: '사용자가 주문을 생성한 뒤 취소하면 알림이 나갈 때까지 어떤 순서로 처리되는지 시퀀스 그림으로 그려 줘'
};

const argv = process.argv.slice(2);
// --reread <work dir> <build dir> <plugin dir>: read a finished run's
// transcript again and print what guidance it opened. Calls no model.
const reread = argv[0] === '--reread';
if (reread) argv.shift();
const [work, buildDir, pluginDir, projectArg] = argv.slice(0, 4).map(a => (a === undefined ? a : path.resolve(a)));
if (reread) {
  console.log(JSON.stringify({ work, ...readTranscript(path.join(work, 'transcript.jsonl')).guidance }));
  process.exit(0);
}
const promptId = argv[4];
const model = argv[5] ?? 'opus';
const prompt = PROMPTS[promptId];
if (!prompt) throw new Error(`unknown prompt id: ${promptId}`);
const project = fs.realpathSync(projectArg);
const bin = path.join(buildDir, 'dist', 'bin.js');
fs.mkdirSync(work, { recursive: true });

const SETTINGS = JSON.stringify({ enabledPlugins: { 'excalidraw-architect@excalidraw-architect': false } });
// Read-only shell commands only.
const TOOLS = [
  'Read', 'Grep', 'Glob', 'LS', 'Skill', 'ToolSearch', 'Agent',
  'mcp__plugin_excalidraw-architect_archdraw',
  'Bash(git:*)', 'Bash(ls:*)', 'Bash(cat:*)', 'Bash(rg:*)', 'Bash(grep:*)', 'Bash(sed:*)', 'Bash(head:*)', 'Bash(wc:*)'
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const sessions = () => {
  const r = spawnSync(process.execPath, [bin, 'session', 'list'], { cwd: project, encoding: 'utf-8' });
  try { return JSON.parse(r.stdout).filter(s => s.projectRoot === project); } catch { return []; }
};
// The script ends every canvas session the project gains during the turn, so
// the project must be a throwaway repository nobody else draws in.
const live = sessions();
if (live.length > 0) {
  console.error(`${project} already has live canvas sessions (${live.map(s => s.session).join(', ')}). Use a fresh fixture repository.`);
  process.exit(2);
}
const known = new Set();
const { sessionsDir } = await import(pathToFileURL(path.join(buildDir, 'dist', 'core', 'sessions.js')).href);
// A session is the host's only when its canvas server started after the host
// did. A slow server can miss the check above; this keeps it out anyway.
const startedAfterHost = key => {
  try {
    return Date.parse(JSON.parse(fs.readFileSync(path.join(sessionsDir(), `${key}.json`), 'utf-8')).startedAt) >= started;
  } catch {
    return false;
  }
};

const browser = await chromium.launch();
const started = Date.now();
const tabs = new Map();
const opened = [];

fs.writeFileSync(path.join(work, 'prompt.txt'), prompt + '\n');
const out = fs.openSync(path.join(work, 'transcript.jsonl'), 'w');
const args = [
  '-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
  '--plugin-dir', pluginDir, '--settings', SETTINGS,
  '--permission-mode', 'dontAsk', '--allowedTools', TOOLS.join(','), '--disallowedTools', 'Write,Edit,NotebookEdit'
];
const host = spawn('claude', args, { cwd: project, env: { ...process.env, ARCHDRAW_BIN: bin }, stdio: ['ignore', out, 'pipe'] });
let stderr = '';
host.stderr.on('data', d => { stderr += d; });
let done = false;
const exit = new Promise(resolve => host.on('close', code => { done = true; resolve(code); }));
const timer = setTimeout(() => host.kill('SIGTERM'), 30 * 60 * 1000);
while (!done) {
  for (const s of sessions()) {
    if (known.has(s.session) || !startedAfterHost(s.session)) continue;
    known.add(s.session);
    opened.push({ session: s.session, url: s.url, openedAt: new Date().toISOString() });
    const page = await browser.newPage({ viewport: { width: 2200, height: 1400 } });
    await page.goto(s.url);
    tabs.set(s.session, page);
  }
  await sleep(500);
}
clearTimeout(timer);
const code = await exit;
fs.writeFileSync(path.join(work, 'stderr.txt'), stderr);

// Every guidance document the agent opened, by its path under the skill
// folder (or `canvas-guide.md`). Only a call that reads counts: the Skill
// tool loads SKILL.md, an MCP resource read names guide://…, a Read or a Grep
// names the file, and a shell command that prints a file names it as an
// argument (`cat`, `head`, `sed`, `rg`, …). A drawing whose label mentions a
// path read nothing, and neither did `ls`, also when its output is piped on.
function guidanceRead(calls) {
  const skillDir = path.join(pluginDir, 'skills', 'archdraw');
  const guide = path.join(buildDir, 'docs', 'canvas-guide.md');
  const seen = new Set();
  // The path under the skill folder that a word of a command or a tool input names, or null.
  const inSkill = (word, folder = '') => {
    // `"${CLAUDE_SKILL_DIR}/SKILL.md"` and `$S/references/x.md` name a file of the skill folder.
    const clean = word.replace(/^["']|["',;)]+$/g, '').replace(/^\$\{?\w+\}?\//, '');
    const at = clean.indexOf('/skills/archdraw/');
    const named = at !== -1 ? clean.slice(at + '/skills/archdraw/'.length)
      : (clean.match(/(?:^|\/)(references(?:\/[\w./-]*)?)$/)?.[1] ?? path.join(folder, clean));
    const rel = path.normalize(named);
    return rel && rel !== '.' && !rel.startsWith('..') && !path.isAbsolute(rel) && fs.existsSync(path.join(skillDir, rel)) ? rel : null;
  };
  const READERS = new Set(['cat', 'head', 'tail', 'sed', 'awk', 'rg', 'grep', 'less', 'more', 'nl', 'bat']);
  for (const c of calls) {
    const input = JSON.stringify(c.input ?? {});
    if (c.name === 'Skill' && /archdraw/.test(input)) seen.add('SKILL.md');
    if (/get_resource|ReadMcpResource/.test(c.name)) {
      for (const m of input.matchAll(/guide:\/\/([\w./-]+)/g)) {
        const rel = m[1] === 'canvas' ? 'canvas-guide.md' : inSkill(`/skills/archdraw/${m[1]}`);
        if (rel) seen.add(rel);
      }
    }
    const file = c.name === 'Read' ? c.input?.file_path : c.name === 'Grep' ? c.input?.path : null;
    if (typeof file === 'string') {
      if (file.endsWith('docs/canvas-guide.md')) seen.add('canvas-guide.md');
      const rel = file.endsWith('.md') ? inSkill(file) : null;
      if (rel) seen.add(rel);
    }
    if (c.name !== 'Bash') continue;
    const shell = String(c.input?.command ?? '');
    // One command at a time: `cd` moves the folder later words are read
    // from, and only the arguments of a command that prints files count.
    let folder = '';
    for (const part of shell.split(/&&|\|\||[;|\n]/)) {
      const words = part.trim().split(/\s+/).filter(Boolean);
      if (words[0] === 'cd' && words[1]) { folder = inSkill(words[1]) ?? folder; continue; }
      // The shim's `guide` command prints the canvas guide.
      if (/scripts\/archdraw["']?$/.test(words[0] ?? '') && words[1] === 'guide') { seen.add('canvas-guide.md'); continue; }
      if (!READERS.has(words[0])) continue;
      for (const word of words.slice(1)) {
        if (/docs\/canvas-guide\.md/.test(word)) seen.add('canvas-guide.md');
        if (!/\.md["']?$/.test(word)) continue;
        const rel = inSkill(word, folder);
        if (rel) seen.add(rel);
      }
    }
  }
  const size = name => {
    try { return fs.statSync(name === 'canvas-guide.md' ? guide : path.join(skillDir, name)).size; } catch { return null; }
  };
  const documents = [...seen].sort().map(name => ({ name, bytes: size(name) }));
  return {
    documents,
    templates: documents.filter(d => d.name.startsWith('references/templates/')).map(d => d.name),
    bytes: documents.reduce((sum, d) => sum + (d.bytes ?? 0), 0)
  };
}

function readTranscript(file) {
  const calls = [];
  let init = null;
  let final = null;
  for (const line of fs.readFileSync(file, 'utf-8').split('\n').filter(Boolean)) {
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.type === 'system' && msg.subtype === 'init') {
      init = {
        plugins: (msg.plugins ?? []).filter(p => p.name.includes('excalidraw')).map(p => p.path ?? p.name),
        skills: (msg.skills ?? []).filter(k => k.includes('archdraw')),
        model: msg.model
      };
    }
    for (const part of msg.message?.content ?? []) {
      if (part.type === 'tool_use') calls.push({ name: part.name, input: part.input, sub: msg.parent_tool_use_id ?? null });
    }
    if (msg.type === 'result') final = msg.result;
  }
  const shell = calls.filter(c => c.name === 'Bash').map(c => c.input?.command ?? '');
  return {
    init,
    finalAnswer: final,
    toolCalls: calls.map(c => c.name),
    skillCalls: calls.filter(c => c.name === 'Skill').map(c => c.input),
    shellCommands: shell,
    gitCommands: shell.filter(c => /\bgit\b/.test(c)),
    filesRead: calls.filter(c => c.name === 'Read').map(c => c.input?.file_path),
    resourcesRead: calls.filter(c => /get_resource|ReadMcpResource/.test(c.name)).map(c => c.input),
    guidance: guidanceRead(calls),
    canvasWrites: calls.filter(c => /batch_create_elements|create_element|update_element/.test(c.name)).length
  };
}

const summary = { promptId, prompt, pluginDir, project, exit: code, seconds: Math.round((Date.now() - started) / 1000), opened, ...readTranscript(path.join(work, 'transcript.jsonl')) };

for (const s of opened) {
  const els = await (await fetch(`${s.url}/api/elements`)).json().then(r => r.elements).catch(() => []);
  fs.writeFileSync(path.join(work, `scene-${s.session}.json`), JSON.stringify(els, null, 2));
  const page = tabs.get(s.session);
  await page.reload();
  await page.waitForTimeout(4000);
  await fetch(`${s.url}/api/viewport`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scrollToContent: true }) });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(work, `tab-${s.session}.png`) });
  for (const frame of els.filter(el => el.type === 'frame')) {
    const exported = await (await fetch(`${s.url}/api/export/image`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 'png', background: true, frame: frame.id })
    })).json().catch(() => ({}));
    if (exported.data) fs.writeFileSync(path.join(work, `frame-${s.session}-${frame.id}.png`), Buffer.from(exported.data, 'base64'));
  }
  // Every word on the canvas, for reading the drawing without the image: free
  // text, and the labels a box or an arrow carries.
  const words = els.flatMap(el => [el.type === 'text' ? el.text : null, el.label?.text ?? null]).filter(Boolean);
  fs.writeFileSync(path.join(work, `text-${s.session}.txt`), words.join('\n---\n') + '\n');
  spawnSync(process.execPath, [bin, 'session', 'end', s.session], { cwd: project });
}
await browser.close();
fs.writeFileSync(path.join(work, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ work, exit: code, seconds: summary.seconds, sessions: opened.length, templates: summary.guidance.templates, guidanceBytes: summary.guidance.bytes, canvasWrites: summary.canvasWrites }));
