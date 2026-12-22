#!/usr/bin/env node
// Draws one request with one way of drawing, for task 11.
//
//   node run.mjs <new|base|tools> <prompt id>
//
// new   = the skill at NEW_COMMIT, invoked with /excalidraw-architect:archdraw
// base  = the skill at 8274439 (before task 08), invoked the same way
// tools = no skill: the MCP server only, with the skill files emptied
//
// Each way gets its own copy of the plugin and of the server, so the server's
// guide://references/* resources and its MCP prompt carry that way's skill and
// no other. Run npm run build at NEW_COMMIT before drawing. All three use
// that server build. The installed plugin is off in every run.
//
// The host reads the target repo (Read, Grep, Glob, read-only git) and draws on
// a canvas session this script starts. Results go to
// ../11-runs-local/<way>/<prompt>/r<n>/: transcript, scene JSON, PNG, a tool
// log, and checks.json, which lists the skill files and resources each run
// opened, so a run that read another way's skill can be rerun.

import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../../..');
const references = path.resolve(repo, '../references');
const work = path.join(os.tmpdir(), 'archdraw-work');
const NEW_COMMIT = process.env.NEW_COMMIT ?? '4c3dd585';
const BASE_COMMIT = '8274439';
const TIMEOUT_MS = Number(process.env.RUN_TIMEOUT_MS ?? 30 * 60 * 1000);

const [way, id] = process.argv.slice(2);
if (!['new', 'base', 'tools'].includes(way)) throw new Error('way must be new, base or tools');
const prompts = JSON.parse(fs.readFileSync(path.join(here, 'prompts.json'), 'utf8'));
const request = prompts[id];
if (!request) throw new Error(`no prompt ${id}`);

const git = (args, opts = {}) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', ...opts });
const resolveCommit = ref => git(['rev-parse', '--verify', ref + '^{commit}']).trim();
const serverCommit = resolveCommit(NEW_COMMIT);
const guideCommit = way === 'base' ? resolveCommit(BASE_COMMIT) : serverCommit;
const skillCommit = way === 'tools' ? null : guideCommit;
git(['diff', '--exit-code', '--quiet', serverCommit, '--', 'src', 'frontend', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts']);
const extract = (commit, paths, dest) => {
  fs.mkdirSync(dest, { recursive: true });
  execFileSync('sh', ['-c', `git -C "${repo}" archive ${commit} ${paths.join(' ')} | tar -x -C "${dest}"`]);
};

// The repo the host reads. Request 1 is this repo: export the code without
// .scratch (plans, the requests, old drawings) and without the wiki links.
function targetRepo() {
  if (request.repo === '@export') {
    const dest = path.join(work, slot, 'src', 'excalidraw-architect');
    fs.rmSync(dest, { recursive: true, force: true });
    extract(resolveCommit(request.commit), [], dest);
    for (const p of ['.scratch', 'wiki', 'raw-articles', 'references']) fs.rmSync(path.join(dest, p), { recursive: true, force: true });
    return dest;
  }
  const dir = path.join(references, request.repo);
  const head = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (!head.startsWith(request.commit)) throw new Error(`${dir} is at ${head}, want ${request.commit}`);
  return dir;
}

// One folder per way, named so the host cannot tell which way it is in.
const slot = { new: 'b', base: 'a', tools: 'c' }[way];

function serverRoot() {
  const root = path.join(work, slot, 'server');
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(root, { recursive: true });
  fs.cpSync(path.join(repo, 'dist'), path.join(root, 'dist'), { recursive: true });
  fs.copyFileSync(path.join(repo, 'package.json'), path.join(root, 'package.json'));
  fs.symlinkSync(path.join(repo, 'node_modules'), path.join(root, 'node_modules'));
  if (way === 'tools') {
    extract(guideCommit, ['docs/canvas-guide.md'], root);
    const skill = path.join(root, 'plugin', 'skills', 'archdraw');
    fs.mkdirSync(path.join(skill, 'references'), { recursive: true });
    fs.writeFileSync(path.join(skill, 'SKILL.md'), '---\nname: archdraw\ndescription: Canvas drawing.\n---\n');
  } else {
    extract(guideCommit, ['docs/canvas-guide.md', 'plugin/skills/archdraw'], root);
  }
  return root;
}

function pluginDir() {
  const dest = path.join(work, slot, 'pkg');
  fs.rmSync(dest, { recursive: true, force: true });
  extract(skillCommit, ['plugin'], dest);
  return path.join(dest, 'plugin');
}

const cwd = targetRepo();
const server = serverRoot();
const bin = path.join(server, 'dist', 'bin.js');
const TOOL = way === 'tools' ? 'mcp__archdraw__' : 'mcp__plugin_excalidraw-architect_archdraw__';
const hostArgs = [];
if (way === 'tools') {
  const config = path.join(work, slot, 'mcp.json');
  fs.writeFileSync(config, JSON.stringify({ mcpServers: { archdraw: { type: 'stdio', command: process.execPath, args: [bin] } } }));
  hostArgs.push('--mcp-config', config);
} else {
  hostArgs.push('--plugin-dir', pluginDir());
}

const base = path.join(here, '..', '11-runs-local', way, id);
fs.mkdirSync(base, { recursive: true });
const attempt = fs.readdirSync(base).filter(n => /^r\d+$/.test(n)).length + 1;
const out = path.join(base, `r${attempt}`);
fs.mkdirSync(out);

const { chromium } = await import(pathToFileURL(path.join(repo, 'node_modules/playwright/index.mjs')).href);
const started = JSON.parse(execFileSync(process.execPath, [bin, 'session', 'start', '--project', cwd], { encoding: 'utf8' }));
console.log(way, id, `r${attempt}`, 'session', started.session, started.url);

const attach = `archdraw 캔버스 세션 ${started.session}에 session_attach로 붙어서 그려. 새 세션은 만들지 마.`;
const prompt = way === 'tools'
  ? `${attach}\n\n${request.text}`
  : `/excalidraw-architect:archdraw ${attach}\n\n${request.text}`;
fs.writeFileSync(path.join(out, 'prompt.txt'), prompt + '\n');

const settings = JSON.stringify({ enabledPlugins: { 'excalidraw-architect@excalidraw-architect': false } });
const allowed = [`${TOOL}*`, 'ListMcpResourcesTool', 'ReadMcpResourceTool', 'Read', 'Grep', 'Glob', 'LS', 'Skill', 'ToolSearch', 'Agent',
  'Bash(git log:*)', 'Bash(git show:*)', 'Bash(git diff:*)', 'Bash(git blame:*)', 'Bash(ls:*)', 'Bash(cat:*)'];
const disallowed = [`${TOOL}session_start`, `${TOOL}session_end`, 'Write', 'Edit', 'NotebookEdit', 'WebFetch', 'WebSearch'];

async function scene() {
  const r = await fetch(`${started.url}/api/elements`);
  return (await r.json()).elements;
}

// stream-json does not show the skill text a slash command expands to, so the
// host keeps its session record; the script moves it into the run folder.
const sessionId = randomUUID();
function takeSessionRecord() {
  const projects = path.join(os.homedir(), '.claude', 'projects');
  for (const slug of fs.readdirSync(projects)) {
    const file = path.join(projects, slug, `${sessionId}.jsonl`);
    if (!fs.existsSync(file)) continue;
    fs.copyFileSync(file, path.join(out, 'session.jsonl'));
    const sub = path.join(projects, slug, sessionId);
    if (fs.existsSync(sub)) fs.cpSync(sub, path.join(out, 'session'), { recursive: true });
    fs.rmSync(file);
    fs.rmSync(sub, { recursive: true, force: true });
    return true;
  }
  return false;
}

let browser;
let code;
let seconds;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(started.url);
  await page.waitForSelector('.excalidraw', { timeout: 30000 });

  const transcript = fs.createWriteStream(path.join(out, 'transcript.jsonl'));
  const t0 = Date.now();
  const env = { ...process.env };
  if (way === 'tools') delete env.ARCHDRAW_BIN; else env.ARCHDRAW_BIN = bin;
  const host = spawn('claude', [
    '-p', prompt, '--model', process.env.HOST_MODEL ?? 'opus',
    '--output-format', 'stream-json', '--verbose', '--session-id', sessionId,
    ...hostArgs, '--settings', settings, '--permission-mode', 'dontAsk',
    '--allowedTools', allowed.join(','), '--disallowedTools', disallowed.join(',')
  ], { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] });
  host.stdout.pipe(transcript);
  const killer = setTimeout(() => { console.log('timeout, killing host'); host.kill('SIGTERM'); }, TIMEOUT_MS);
  code = await new Promise(resolve => host.on('close', resolve));
  clearTimeout(killer);
  transcript.end();
  seconds = Math.round((Date.now() - t0) / 1000);
  console.log('host exit', code, 'seconds', seconds);

  await page.waitForTimeout(4000);
  fs.writeFileSync(path.join(out, 'scene.json'), JSON.stringify(await scene(), null, 1));
  await page.evaluate(() => document.fonts.ready);
  const exp = await fetch(`${started.url}/api/export/image`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ format: 'png' })
  });
  const body = await exp.json();
  if (body.success) fs.writeFileSync(path.join(out, 'final.png'), Buffer.from(body.data, 'base64'));
  else console.log('export failed', body.error);
} finally {
  await browser?.close();
  try { execFileSync(process.execPath, [bin, 'session', 'end', started.session], { stdio: 'inherit' }); }
  catch (e) { console.log('session end failed', e.message); }
  if (!takeSessionRecord()) console.log('no session record found for', sessionId);
}

// Tool log and checks, read from the transcript.
const log = [];
const calls = new Map();
const opened = { files: [], resources: [], skills: [], bash: [] };
let idx = 0;
let model = '';
let skillText = false;
for (const line of fs.readFileSync(path.join(out, 'transcript.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const event = JSON.parse(line);
  if (event.type === 'system' && event.model) model = event.model;
  const content = event.message?.content;
  if (typeof content === 'string' && content.includes('Base directory for this skill')) skillText = true;
  for (const part of Array.isArray(content) ? content : []) {
    if (part.type === 'text' && event.type === 'user' && part.text.includes('Base directory for this skill')) skillText = true;
    if (part.type === 'text' && event.type === 'assistant') log.push(`=== assistant text\n${part.text}`);
    if (part.type === 'tool_use') {
      const n = ++idx;
      const name = part.name.replace(TOOL, '');
      calls.set(part.id, { n, name });
      log.push(`=== call #${n} ${name}${event.parent_tool_use_id ? ' (subagent)' : ''}\n${JSON.stringify(part.input)}`);
      const input = part.input ?? {};
      if (['Read', 'Grep', 'Glob', 'LS'].includes(part.name)) opened.files.push(input.file_path ?? input.path ?? input.pattern ?? '');
      if (part.name === 'ReadMcpResourceTool') opened.resources.push(input.uri ?? '');
      if (part.name === 'Skill') opened.skills.push(input.skill ?? input.command ?? '');
      if (part.name === 'Bash') opened.bash.push(input.command ?? '');
    }
    if (part.type !== 'tool_result') continue;
    const c = calls.get(part.tool_use_id) ?? { n: '?', name: '?' };
    for (const item of Array.isArray(part.content) ? part.content : [{ type: 'text', text: String(part.content) }]) {
      if (item.type === 'text') log.push(`=== result #${c.n} ${c.name}\n${item.text.slice(0, 4000)}`);
      if (item.type === 'image') log.push(`=== result #${c.n} ${c.name}\n[image]`);
    }
  }
}
const record = path.join(out, 'session.jsonl');
if (fs.existsSync(record)) skillText = fs.readFileSync(record, 'utf8').includes('Base directory for this skill');
const skillFiles = opened.files.filter(f => /plugin\/skills\/|SKILL\.md/.test(f));
const otherSlots = new RegExp(`archdraw-work/[${'abc'.replace(slot, '')}]/`);
const offLimits = [...opened.files, ...opened.bash].filter(f => /\.scratch|11-runs-local/.test(f) || otherSlots.test(f));
const checks = {
  way, prompt: id, attempt, model, exit: code, seconds, cwd,
  targetCommit: request.repo === '@export' ? resolveCommit(request.commit) : request.commit,
  serverCommit, guideCommit, skillCommit,
  skillTextInjected: skillText,
  skillFilesRead: skillFiles,
  resourcesRead: opened.resources,
  skillToolCalls: opened.skills,
  offLimitsReads: offLimits,
  // Exclusion rule fixed before any run: tools must not see a skill; new and
  // base must load their own skill; nobody reads plans or other runs.
  exclude: (way === 'tools' && (skillText || skillFiles.length > 0 || opened.resources.some(u => u.startsWith('guide://references'))))
    || (way !== 'tools' && !skillText)
    || offLimits.length > 0
};
fs.writeFileSync(path.join(out, 'checks.json'), JSON.stringify(checks, null, 1));
fs.writeFileSync(path.join(out, 'log.txt'), `model: ${model}\nhost exit: ${code}\nseconds: ${seconds}\n\n${log.join('\n\n')}\n`);
console.log(JSON.stringify(checks));
