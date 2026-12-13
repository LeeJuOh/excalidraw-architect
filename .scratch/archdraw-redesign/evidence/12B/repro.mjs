#!/usr/bin/env node
// The snapshot-restore case of surveys/2026-12-12-removed-code-evidence.md,
// sent straight to a canvas server: which code evidence is stored and which is
// refused, with and without a commit. It asserts nothing; it prints what the
// build under test answered, so the same run on main and on the branch can be
// laid side by side.
//
//   node .scratch/archdraw-redesign/evidence/12B/repro.mjs <build dir> [<repo to clone>]
//
// <build dir> holds dist/, docs/, plugin/, package.json and node_modules. The
// project is a throwaway clone of <repo> (default: this one) checked out at
// 06bba7f, and HOME is a sandbox, so no canvas session or file of the user is
// touched.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const buildDir = path.resolve(process.argv[2] ?? '.');
const sourceRepo = path.resolve(process.argv[3] ?? path.join(here, '../../../..'));
const binPath = path.join(buildDir, 'dist', 'bin.js');

const BEFORE = '7ee673f7cedac9a49dc647daeeeabb150042d7d2';
const AFTER = '06bba7f3e901864c130df9c3f8ced30fad083eee';
const FILE = 'src/core/mcp-dispatch.ts';
const CLEAR_THEN_RESTORE =
  'await clearCanvas();\n        const restored = await batchCreateElementsOnCanvas(snapshot.elements, { copy: true });';
const RESTORE_WITH_REPLACE =
  'const restored = await batchCreateElementsOnCanvas(snapshot.elements, { copy: true, replace: true });';
const CLEAR_ONLY = 'await clearCanvas();';

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-12b-repro-')));
const home = path.join(sandbox, 'home');
const project = path.join(sandbox, 'project');
fs.mkdirSync(home);
const git = (args, cwd) => {
  const result = spawnSync('git', args, { cwd, encoding: 'utf-8' });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
  return result.stdout.trim();
};
git(['clone', '--quiet', '--no-checkout', sourceRepo, project]);
git(['checkout', '--quiet', '--detach', AFTER], project);

const env = { ...process.env, HOME: home, LOG_LEVEL: 'error' };
delete env.PORT;
const cli = args => spawnSync(process.execPath, [binPath, ...args], { cwd: sandbox, env, encoding: 'utf-8' });
const started = cli(['session', 'start', '--project', project]);
if (started.status !== 0) throw new Error(`session start failed: ${started.stderr}`);
const session = JSON.parse(started.stdout).session;
const sessionsDir = path.join(home, '.excalidraw-architect', 'sessions');
const { port } = JSON.parse(fs.readFileSync(path.join(sessionsDir, `${session}.json`), 'utf-8'));
const base = `http://127.0.0.1:${port}`;

async function api(method, route, body) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}
const stored = async () => (await api('GET', '/api/elements')).json.elements;

const boxes = () => [
  { id: 'mcp', type: 'rectangle', x: 0, y: 0, width: 200, height: 60, label: { text: 'MCP 프로세스' } },
  { id: 'canvas', type: 'rectangle', x: 440, y: 0, width: 200, height: 60, label: { text: '캔버스 서버' } }
];
const arrow = (id, quote, commit, y = 30) => ({
  id, type: 'arrow', x: 200, y, points: [[0, 0], [240, 0]], start: { id: 'mcp' }, end: { id: 'canvas' },
  evidence: commit === undefined ? { tag: 'code', path: FILE, quote } : { tag: 'code', path: FILE, quote, commit }
});
const short = sha => (sha === undefined ? 'none' : sha.slice(0, 7));

const rows = [];
async function attempt(name, arrows) {
  await api('DELETE', '/api/elements/clear');
  const res = await api('POST', '/api/elements/batch', { elements: [...boxes(), ...arrows] });
  const after = await stored();
  rows.push({
    case: name,
    status: res.status,
    stored: after.length,
    storedCommits: after.filter(el => el.type === 'arrow').map(el => short(el.evidence?.commit)),
    error: res.status === 200 ? undefined : res.json.error
  });
  return res;
}

try {
  await attempt('before lines, no commit', [arrow('removed', CLEAR_THEN_RESTORE)]);
  await attempt('after line, no commit', [arrow('changed', RESTORE_WITH_REPLACE)]);
  await attempt('clearCanvas() alone, no commit', [arrow('removed', CLEAR_ONLY)]);
  await attempt('before lines at 7ee673f', [arrow('removed', CLEAR_THEN_RESTORE, BEFORE)]);
  await attempt('after line at 06bba7f', [arrow('changed', RESTORE_WITH_REPLACE, AFTER)]);
  await attempt('before lines at 06bba7f (swapped)', [arrow('removed', CLEAR_THEN_RESTORE, AFTER)]);
  await attempt('after line at 7ee673f (swapped)', [arrow('changed', RESTORE_WITH_REPLACE, BEFORE)]);
  await attempt('both swapped, one write', [
    arrow('removed', CLEAR_THEN_RESTORE, AFTER),
    arrow('changed', RESTORE_WITH_REPLACE, BEFORE, 50)
  ]);
  await attempt('clearCanvas() alone at 7ee673f', [arrow('removed', CLEAR_ONLY, BEFORE)]);
  await attempt('clearCanvas() alone at 06bba7f', [arrow('removed', CLEAR_ONLY, AFTER)]);
  await attempt('before lines at a commit that is not in the clone', [
    arrow('removed', CLEAR_THEN_RESTORE, '0123456789abcdef0123456789abcdef01234567')
  ]);
  await attempt('before lines at HEAD (a name, not a hash)', [arrow('removed', CLEAR_THEN_RESTORE, 'HEAD')]);

  // The drawing the plan asks for: both calls in one drawing, each with its commit.
  await attempt('both, each at its own commit, one write', [
    arrow('removed', CLEAR_THEN_RESTORE, BEFORE),
    arrow('changed', RESTORE_WITH_REPLACE, AFTER, 50)
  ]);
  const described = cli(['describe', '--session', session]);
  const evidenceLines = described.stdout.split('\n').filter(line => line.includes('evidence:')).map(line => line.trim());

  // Save the drawing to a file, end the session, start a new one, open the file.
  const drawing = path.join(sandbox, 'restore.excalidraw');
  const exported = cli(['export', '--out', drawing, '--session', session]);
  const exportOk = exported.status === 0 && fs.existsSync(drawing);
  if (!exportOk) fs.writeFileSync(drawing, JSON.stringify({ type: 'excalidraw', version: 2, elements: await stored() }));
  const ended = cli(['session', 'end', session]);
  const restarted = cli(['session', 'start', '--project', project]);
  const session2 = JSON.parse(restarted.stdout).session;
  const imported = cli(['import', drawing, '--session', session2]);
  const reopened = cli(['describe', '--session', session2]);
  const reopenedLines = reopened.stdout.split('\n').filter(line => line.includes('evidence:')).map(line => line.trim());
  cli(['session', 'end', session2]);

  console.log(JSON.stringify({
    build: path.basename(buildDir),
    projectHead: git(['rev-parse', '--short', 'HEAD'], project),
    rows,
    describeAfterWrite: evidenceLines,
    savedWith: exportOk ? 'export' : 'GET /api/elements (export failed)',
    firstSessionEnded: ended.status === 0,
    reopenedInNewSession: session2 !== session,
    importStatus: imported.status,
    importStale: (() => { try { return JSON.parse(imported.stdout).staleEvidence; } catch { return imported.stdout.slice(0, 400); } })(),
    describeAfterReopen: reopenedLines
  }, null, 2));
} finally {
  for (const file of fs.existsSync(sessionsDir) ? fs.readdirSync(sessionsDir).filter(f => f.endsWith('.json')) : []) {
    try { process.kill(JSON.parse(fs.readFileSync(path.join(sessionsDir, file), 'utf-8')).pid, 'SIGKILL'); } catch { /* gone */ }
  }
  fs.rmSync(sandbox, { recursive: true, force: true });
}
