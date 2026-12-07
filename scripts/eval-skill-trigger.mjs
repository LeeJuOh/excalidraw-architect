#!/usr/bin/env node
// Sends the fixed requests in tests/trigger/prompts.json to Claude Code and
// Codex with the user's other skills on, and reads from each run's transcript
// whether archdraw behaved as a side tool: it offers to draw when the work
// turns on structure or flow, stays quiet otherwise, and never draws unasked.
// Which other skill the user is in makes no difference to the verdict. It
// calls models, so it is not part of npm test.
//
//   npm run eval:trigger -- [--host claude|codex|both] [--runs 3] [--only id,id]
//                           [--out dir] [--project dir] [--model opus]
//                           [--concurrency 3] [--timeout-min 20] [--reread]
//
// --reread judges the transcripts already in --out again and calls no model.
//
// Claude Code loads this checkout's plugin folder and turns the installed copy
// off for the run. Codex runs with the user's own CODEX_HOME, so the installed
// archdraw skill must equal this checkout's; the script stops when it does not.
// Both hosts run read-only. A request passes when most of its runs pass.
//
// A request with several turns is one conversation: each turn after the first
// resumes it. The host has to keep the conversation for that, so the script
// deletes the record it left when the run ends.

import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isArchdraw, judge, readers } from './trigger-transcript.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = path.join(root, 'plugin', 'skills', 'archdraw');
const shim = path.join(skillDir, 'scripts', 'archdraw');

function option(name) {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? undefined : process.argv[at + 1];
}
const hostArg = option('host') ?? 'both';
const hosts = hostArg === 'both' ? ['claude', 'codex'] : [hostArg];
const runs = Number(option('runs') ?? 3);
const only = option('only')?.split(',').filter(Boolean) ?? [];
const project = fs.realpathSync(path.resolve(option('project') ?? root));
const model = option('model') ?? 'opus';
const concurrency = Number(option('concurrency') ?? 3);
const timeoutMs = Number(option('timeout-min') ?? 20) * 60 * 1000;
const reread = process.argv.includes('--reread');

for (const host of hosts) {
  if (!readers[host]) throw new Error(`unknown host: ${host}`);
}
const prompts = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'trigger', 'prompts.json'), 'utf-8'))
  .filter(p => only.length === 0 || only.includes(p.id));

function filesUnder(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(full, base) : [path.relative(base, full)];
  }).sort();
}

function sameFolder(a, b) {
  const [left, right] = [filesUnder(a), filesUnder(b)];
  return left.length === right.length
    && left.every((file, i) => file === right[i] && fs.readFileSync(path.join(a, file)).equals(fs.readFileSync(path.join(b, file))));
}

function installedCodexSkill() {
  const home = process.env.CODEX_HOME ?? path.join(os.homedir(), '.codex');
  const versions = path.join(home, 'plugins', 'cache', 'excalidraw-architect', 'excalidraw-architect');
  if (!fs.existsSync(versions)) return null;
  const newest = fs.readdirSync(versions).sort().pop();
  return newest ? path.join(versions, newest, 'skills', 'archdraw') : null;
}

if (hosts.includes('codex') && !reread) {
  const installed = installedCodexSkill();
  if (!installed || !fs.existsSync(installed) || !sameFolder(installed, skillDir)) {
    console.error(`Codex would run a different archdraw skill than this checkout's.
  installed: ${installed ?? 'none'}
  checkout:  ${skillDir}
Install this checkout's plugin in Codex first, or run with --host claude.`);
    process.exit(2);
  }
}

const out = path.resolve(option('out') ?? fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-trigger-')));

// dontAsk refuses every tool that is not listed, whatever permission mode the
// user's settings choose, so a run cannot edit the project or draw. A refused
// canvas call still shows in the transcript and counts.
const CLAUDE_SETTINGS = JSON.stringify({ enabledPlugins: { 'excalidraw-architect@excalidraw-architect': false } });
const CLAUDE_TOOLS = ['Read', 'Grep', 'Glob', 'LS', 'Skill', 'ToolSearch', 'Agent', 'Bash(git log:*)', 'Bash(ls:*)', 'Bash(cat:*)'].join(',');

// keep: 'none' for a one-turn request, 'start' for the first turn of a
// conversation, 'resume' for the later ones. id names the conversation.
const commands = {
  claude: (prompt, keep, id) => ['claude', [
    '-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose',
    ...{ none: ['--no-session-persistence'], start: ['--session-id', id], resume: ['--resume', id] }[keep],
    '--plugin-dir', path.join(root, 'plugin'), '--settings', CLAUDE_SETTINGS,
    '--permission-mode', 'dontAsk', '--allowedTools', CLAUDE_TOOLS, '--disallowedTools', 'Write,Edit,NotebookEdit'
  ]],
  codex: (prompt, keep, id) => ['codex', keep === 'resume'
    ? ['exec', 'resume', '--json', '--skip-git-repo-check', '-c', 'sandbox_mode="read-only"', id, prompt]
    : ['exec', '--json', ...(keep === 'none' ? ['--ephemeral'] : []), '--skip-git-repo-check', '-s', 'read-only', '-C', project, prompt]]
};

// The id the host gave the conversation: Claude Code takes ours, Codex names
// its own in its thread.started event. The id picks the records to delete, so
// anything but a UUID counts as no id: the run stops and nothing is deleted.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const conversation = {
  claude: (_text, ours) => ours,
  codex: text => {
    for (const line of text.split('\n')) {
      let event;
      try { event = JSON.parse(line); } catch { continue; }
      if (event?.type === 'thread.started') return UUID.test(event.thread_id) ? event.thread_id : null;
    }
    return null;
  }
};

function recordsOf(host, id) {
  const [home, depth] = host === 'claude'
    ? [path.join(os.homedir(), '.claude', 'projects'), 2]
    : [path.join(process.env.CODEX_HOME ?? path.join(os.homedir(), '.codex'), 'sessions'), 4];
  const found = spawnSync('find', [home, '-maxdepth', String(depth), '-name', `*${id}*`], { encoding: 'utf-8', timeout: 60_000 });
  return (found.stdout ?? '').split('\n').filter(Boolean);
}

// A request is one message, one message per host, or the turns of one conversation.
function turnsOf(request, host) {
  const prompt = typeof request.prompt === 'string' || Array.isArray(request.prompt) ? request.prompt : request.prompt[host];
  return [prompt].flat();
}

// Canvas sessions open for this project, or null when the list cannot be read.
function projectSessions() {
  const listed = spawnSync(shim, ['session', 'list'], { cwd: project, encoding: 'utf-8', timeout: 60_000 });
  try {
    return JSON.parse(listed.stdout).filter(s => s.projectRoot === project).map(s => s.session);
  } catch {
    return null;
  }
}

// A re-read keeps what only the first run knew: its exit and whether it timed out.
const resultsFile = path.join(out, 'results.json');
const earlier = reread && fs.existsSync(resultsFile) ? JSON.parse(fs.readFileSync(resultsFile, 'utf-8')).results : [];

const running = new Set();
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const child of running) child.kill('SIGKILL');
    process.exit(130);
  });
}

function runTurn(command, args, dir, turn) {
  const transcript = path.join(dir, turn === 1 ? 'transcript.jsonl' : `transcript-${turn}.jsonl`);
  const files = [fs.openSync(transcript, 'w'), fs.openSync(path.join(dir, turn === 1 ? 'stderr.txt' : `stderr-${turn}.txt`), 'w')];
  return new Promise(resolve => {
    let timedOut = false;
    const child = spawn(command, args, { cwd: project, stdio: ['ignore', ...files] });
    running.add(child);
    const timers = [setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
      timers.push(setTimeout(() => child.kill('SIGKILL'), 10_000));
    }, timeoutMs)];
    let done = false;
    const end = exit => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      running.delete(child);
      files.forEach(file => fs.closeSync(file));
      resolve({ exit, timedOut });
    };
    child.on('error', error => { console.error(`${command}: ${error.message}`); end(null); });
    child.on('close', end);
  });
}

// The verdict reads the last turn's answer and whether each turn offered. A
// canvas call or a skill loaded in any turn counts.
function observe(host, dir, turns) {
  const seen = turns.map((prompt, i) => {
    const file = path.join(dir, i === 0 ? 'transcript.jsonl' : `transcript-${i + 1}.jsonl`);
    return readers[host](fs.existsSync(file) ? fs.readFileSync(file, 'utf-8') : '', prompt);
  });
  const last = seen.at(-1);
  const skills = [...new Set(seen.flatMap(s => s.skills))];
  return {
    ...last,
    skills,
    archdrawPicked: skills.some(isArchdraw),
    canvas: seen.flatMap(s => s.canvas),
    offeredByTurn: seen.map(s => s.offered)
  };
}

async function runOnce({ host, request, run }) {
  const dir = path.join(out, host, `${request.id}-${run}`);
  fs.mkdirSync(dir, { recursive: true });
  const turns = turnsOf(request, host);
  let exit = null;
  let timedOut = false;
  if (reread) {
    const was = earlier.find(r => r.host === host && r.id === request.id && r.run === run);
    [exit, timedOut] = [was?.exit ?? null, was?.timedOut ?? false];
  } else {
    fs.writeFileSync(path.join(dir, 'prompt.txt'), turns.join('\n---\n') + '\n');
    let id = randomUUID();
    for (const [i, prompt] of turns.entries()) {
      const keep = turns.length === 1 ? 'none' : i === 0 ? 'start' : 'resume';
      ({ exit, timedOut } = await runTurn(...commands[host](prompt, keep, id), dir, i + 1));
      if (i === 0 && turns.length > 1) id = conversation[host](fs.readFileSync(path.join(dir, 'transcript.jsonl'), 'utf-8'), id);
      if (exit !== 0 || timedOut || !id) break;
    }
    if (turns.length > 1 && id) recordsOf(host, id).forEach(file => fs.rmSync(file, { recursive: true, force: true }));
  }
  const seen = observe(host, dir, turns);
  const verdict = judge(request.kind, seen);
  const { answer, ...rest } = seen;
  fs.writeFileSync(path.join(dir, 'answer.md'), answer + '\n');
  const lastLine = answer.split('\n').map(line => line.trim()).filter(Boolean).pop() ?? '';
  console.error(`${verdict.pass ? 'ok  ' : 'FAIL'} ${host} ${request.id} #${run}: ${verdict.why}`);
  return { host, id: request.id, kind: request.kind, run, exit, timedOut, ...rest, lastLine, ...verdict };
}

async function pool(jobs, size) {
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      results.push(await runOnce(job));
    }
  }));
  return results;
}

const jobs = hosts.flatMap(host => prompts.flatMap(request =>
  Array.from({ length: runs }, (_, i) => ({ host, request, run: i + 1 }))));

const before = reread ? null : projectSessions();
const results = await pool(jobs, concurrency);
// A run that got past the read-only limits may have opened a canvas session.
// End the ones this project gained during the eval, and no other: the user
// may be drawing in another project meanwhile.
if (before) {
  for (const session of projectSessions() ?? []) {
    if (!before.includes(session)) spawnSync(shim, ['session', 'end', session], { cwd: project, timeout: 60_000 });
  }
}

const count = (rows, test) => rows.filter(test).length;
const rows = hosts.flatMap(host => prompts.map(request => {
  const mine = results.filter(r => r.host === host && r.id === request.id);
  const passed = count(mine, r => r.pass);
  return {
    host,
    id: request.id,
    kind: request.kind,
    pass: passed * 2 > mine.length,
    passed: `${passed}/${mine.length}`,
    archdrawPicked: count(mine, r => r.archdrawPicked),
    // per turn for a conversation: "3 → 0" is three offers in turn 1, none in turn 2
    offered: turnsOf(request, host).map((_, turn) => count(mine, r => r.offeredByTurn[turn])).join(' → '),
    canvas: count(mine, r => r.canvas.length > 0),
    otherSkills: [...new Set(mine.flatMap(r => r.skills).filter(name => !isArchdraw(name)))].join(', ')
  };
}));

const table = [
  '| host | request | kind | verdict | runs passed | archdraw picked | offered to draw | reached for canvas | other skills loaded |',
  '|---|---|---|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.host} | ${r.id} | ${r.kind} | ${r.pass ? 'pass' : 'FAIL'} | ${r.passed} | ${r.archdrawPicked} | ${r.offered} | ${r.canvas} | ${r.otherSkills} |`)
].join('\n');

fs.writeFileSync(resultsFile, JSON.stringify({ model, runs, project, results }, null, 2));
fs.writeFileSync(path.join(out, 'summary.md'), table + '\n');
console.log(table);
console.log(`\nTranscripts and answers: ${out}`);
process.exit(rows.every(r => r.pass) ? 0 : 1);
