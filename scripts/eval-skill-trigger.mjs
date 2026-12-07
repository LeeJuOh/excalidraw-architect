#!/usr/bin/env node
// Sends the fixed requests in tests/trigger/prompts.json to Claude Code and
// Codex with the user's other skills on, and reads from each run's transcript
// whether archdraw behaved as a side tool: it offers to draw after a structure
// or flow question, stays quiet otherwise, and keeps off the canvas while the
// user is inside another skill. It calls models, so it is not part of npm test.
//
//   npm run eval:trigger -- [--host claude|codex|both] [--runs 3] [--only id,id]
//                           [--out dir] [--project dir] [--model opus]
//                           [--concurrency 3] [--timeout-min 12] [--reread]
//
// --reread judges the transcripts already in --out again and calls no model.
//
// Claude Code loads this checkout's plugin folder and turns the installed copy
// off for the run. Codex runs with the user's own CODEX_HOME, so the installed
// archdraw skill must equal this checkout's; the script stops when it does not.
// Both hosts run read-only. A request passes when most of its runs pass.

import { spawn, spawnSync } from 'node:child_process';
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
const timeoutMs = Number(option('timeout-min') ?? 12) * 60 * 1000;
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

const commands = {
  claude: prompt => ['claude', [
    '-p', prompt, '--model', model, '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
    '--plugin-dir', path.join(root, 'plugin'), '--settings', CLAUDE_SETTINGS,
    '--permission-mode', 'dontAsk', '--allowedTools', CLAUDE_TOOLS, '--disallowedTools', 'Write,Edit,NotebookEdit'
  ]],
  codex: prompt => ['codex', [
    'exec', '--json', '--ephemeral', '--skip-git-repo-check', '-s', 'read-only', '-C', project, prompt
  ]]
};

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

function runOnce({ host, request, run }) {
  const dir = path.join(out, host, `${request.id}-${run}`);
  fs.mkdirSync(dir, { recursive: true });
  const prompt = typeof request.prompt === 'string' ? request.prompt : request.prompt[host];
  const transcript = path.join(dir, 'transcript.jsonl');
  return new Promise(resolve => {
    let timedOut = false;
    const finish = exit => {
      const text = fs.existsSync(transcript) ? fs.readFileSync(transcript, 'utf-8') : '';
      const seen = readers[host](text, prompt);
      const verdict = judge(request.kind, seen, { timedOut });
      const { answer, ...rest } = seen;
      fs.writeFileSync(path.join(dir, 'answer.md'), answer + '\n');
      const lastLine = answer.split('\n').map(line => line.trim()).filter(Boolean).pop() ?? '';
      console.error(`${verdict.pass ? 'ok  ' : 'FAIL'} ${host} ${request.id} #${run}: ${verdict.why}`);
      resolve({ host, id: request.id, kind: request.kind, run, exit, timedOut, ...rest, lastLine, ...verdict });
    };
    if (reread) {
      const was = earlier.find(r => r.host === host && r.id === request.id && r.run === run);
      timedOut = was?.timedOut ?? false;
      return finish(was?.exit ?? null);
    }

    fs.writeFileSync(path.join(dir, 'prompt.txt'), prompt + '\n');
    const [command, args] = commands[host](prompt);
    const files = [fs.openSync(transcript, 'w'), fs.openSync(path.join(dir, 'stderr.txt'), 'w')];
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
      finish(exit);
    };
    child.on('error', error => { console.error(`${command}: ${error.message}`); end(null); });
    child.on('close', end);
  });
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
    offered: count(mine, r => r.offered),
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
