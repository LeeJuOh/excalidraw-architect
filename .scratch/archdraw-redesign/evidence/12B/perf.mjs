#!/usr/bin/env node
// Task 12B performance: one POST /api/elements/batch that writes twenty arrows,
// each with its own quote from one file. Every run starts a new, empty canvas
// session, sends the write once and times it from request to parsed response.
//
// `current` is evidence without a commit, on main and on the branch, main
// first, alternating, five runs each. It fails when the branch median is above
// main's highest run. `commit` is the same write with the commit of the file
// in every evidence; main has no such check, so only the branch runs it. A run
// that stores fewer than twenty arrows fails.
//
//   node .scratch/archdraw-redesign/evidence/12B/perf.mjs <main build dir> [<branch build dir>] > perf.jsonl
//
// A build dir holds dist/, docs/, plugin/, package.json and node_modules. HOME
// and the project are a sandbox, so no canvas session of the user is touched.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const mainDir = path.resolve(process.argv[2] ?? '');
const branchDir = path.resolve(process.argv[3] ?? path.join(here, '../../../..'));
if (!process.argv[2]) throw new Error('give the main build dir');

const ARROWS = 20;
const RUNS = 5;
const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-12b-perf-')));
const home = path.join(sandbox, 'home');
const project = path.join(sandbox, 'project');
fs.mkdirSync(home);
fs.mkdirSync(path.join(project, 'src'), { recursive: true });

// 400 lines, so the file is read and searched like a real one; twenty of them are cited.
const quoteOf = i => `await step${String(i).padStart(2, '0')}.run(order, receipt);`;
const lines = [];
for (let i = 0; i < 400; i++) lines.push(i % 20 === 7 ? `  ${quoteOf(Math.floor(i / 20))}` : `  const value${i} = compute(${i}, "${'x'.repeat(40)}");`);
fs.writeFileSync(path.join(project, 'src', 'flow.ts'), `export async function flow(order, receipt) {\n${lines.join('\n')}\n}\n`);

const gitEnv = {
  ...process.env, HOME: home, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'perf', GIT_AUTHOR_EMAIL: 'perf@example.invalid', GIT_COMMITTER_NAME: 'perf', GIT_COMMITTER_EMAIL: 'perf@example.invalid'
};
const git = (...args) => {
  const result = spawnSync('git', args, { cwd: project, env: gitEnv, encoding: 'utf-8' });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
  return result.stdout.trim();
};
git('init', '--quiet', '-b', 'main');
git('add', '-A');
git('commit', '--quiet', '-m', 'flow');
const commit = git('rev-parse', 'HEAD');

const env = { ...process.env, HOME: home, LOG_LEVEL: 'error' };
delete env.PORT;
const sessionsDir = path.join(home, '.excalidraw-architect', 'sessions');

function elements(withCommit) {
  const boxes = [
    { id: 'order', type: 'rectangle', x: 0, y: 0, width: 200, height: 60 },
    { id: 'payment', type: 'rectangle', x: 440, y: 0, width: 200, height: 60 }
  ];
  const arrows = Array.from({ length: ARROWS }, (_, i) => ({
    id: `step${i}`, type: 'arrow', x: 200, y: 30, points: [[0, 0], [240, 0]], start: { id: 'order' }, end: { id: 'payment' },
    evidence: { tag: 'code', path: 'src/flow.ts', quote: quoteOf(i), ...(withCommit ? { commit } : {}) }
  }));
  return [...boxes, ...arrows];
}

async function run(side, buildDir, mode) {
  const bin = path.join(buildDir, 'dist', 'bin.js');
  const cli = args => spawnSync(process.execPath, [bin, ...args], { cwd: sandbox, env, encoding: 'utf-8' });
  const started = cli(['session', 'start', '--project', project]);
  if (started.status !== 0) throw new Error(`session start failed: ${started.stderr}`);
  const session = JSON.parse(started.stdout).session;
  const { port } = JSON.parse(fs.readFileSync(path.join(sessionsDir, `${session}.json`), 'utf-8'));
  const url = `http://127.0.0.1:${port}`;
  try {
    const body = JSON.stringify({ elements: elements(mode === 'commit') });
    const t0 = performance.now();
    const response = await fetch(`${url}/api/elements/batch`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    const json = await response.json();
    const ms = performance.now() - t0;
    const stored = (await (await fetch(`${url}/api/elements`)).json()).elements.filter(el => el.type === 'arrow');
    return {
      side, mode, ms: Number(ms.toFixed(2)), status: response.status,
      storedArrows: stored.length,
      storedWithCommit: stored.filter(el => el.evidence?.commit === commit).length,
      storedWithEvidence: stored.filter(el => el.evidence?.tag === 'code').length,
      error: response.status === 200 ? undefined : json.error
    };
  } finally {
    cli(['session', 'end', session]);
  }
}

const rows = [];
const record = row => { rows.push(row); console.log(JSON.stringify(row)); };
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const describe = xs => `${xs.join(', ')} ms (median ${median(xs)}, ${Math.min(...xs)}–${Math.max(...xs)})`;
try {
  for (let i = 0; i < RUNS; i++) {
    record(await run('main', mainDir, 'current'));
    record(await run('branch', branchDir, 'current'));
  }
  for (let i = 0; i < RUNS; i++) record(await run('branch', branchDir, 'commit'));

  const of = (side, mode) => rows.filter(r => r.side === side && r.mode === mode);
  const ms = (side, mode) => of(side, mode).map(r => r.ms);
  const allStored = rows.every(r => r.status === 200 && r.storedArrows === ARROWS && r.storedWithEvidence === ARROWS);
  const commitsStored = of('branch', 'commit').every(r => r.storedWithCommit === ARROWS);
  const slower = median(ms('branch', 'current')) > Math.max(...ms('main', 'current'));
  const summary = [
    `main ${spawnSync('git', ['-C', mainDir, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf-8' }).stdout.trim() || '(archive)'}, branch ${spawnSync('git', ['-C', branchDir, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf-8' }).stdout.trim()}, node ${process.version}`,
    `current file: main ${describe(ms('main', 'current'))}; branch ${describe(ms('branch', 'current'))}; ${slower ? 'FAIL' : 'pass'}`,
    `commit named (branch only): ${describe(ms('branch', 'commit'))}; ${commitsStored ? 'every arrow stored with its commit' : 'FAIL: an arrow lost its commit'}`,
    `stored arrows per run: ${rows.map(r => r.storedArrows).join(', ')}; ${allStored ? 'pass' : 'FAIL'}`
  ];
  console.error(summary.join('\n'));
  if (slower || !allStored || !commitsStored) process.exitCode = 1;
} finally {
  for (const file of fs.existsSync(sessionsDir) ? fs.readdirSync(sessionsDir).filter(f => f.endsWith('.json')) : []) {
    try { process.kill(JSON.parse(fs.readFileSync(path.join(sessionsDir, file), 'utf-8')).pid, 'SIGKILL'); } catch { /* gone */ }
  }
  fs.rmSync(sandbox, { recursive: true, force: true });
}
