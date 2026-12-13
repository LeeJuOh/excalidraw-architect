#!/usr/bin/env node
// Task 12B real check in Claude Code. One prompt, one turn: the host draws what
// changed in the snapshot restore between 7ee673f and 06bba7f. It loads the
// given plugin folder with --plugin-dir and a session-only --settings that
// turns the installed copy off, and the shim runs the given build
// (ARCHDRAW_BIN). When the agent opens a canvas session, this script opens a
// headless Chromium tab on it, as a user would.
//
// After the turn it follows the code evidence through the life of the drawing:
//   1. as the agent wrote it,
//   2. after the tab sent the whole scene back ("Sync to Backend"),
//   3. after the drawing was saved to a file, the session ended, and the file
//      opened in a new session,
//   4. and it writes each evidence again with the other commit of the range,
//      which the server must refuse unless that commit has the same text once.
//
//   node real-check.mjs <work dir> <build dir> <plugin dir> <project dir> [model]
//
// <project dir> is the host's working folder: a throwaway clone with the
// planning notes removed, so the agent cannot read the expected answer there.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const PROMPT = '7ee673f와 06bba7f 사이에서 스냅샷 복원 과정이 어떻게 달라졌는지 그려 줘';
const RANGE = ['7ee673f7cedac9a49dc647daeeeabb150042d7d2', '06bba7f3e901864c130df9c3f8ced30fad083eee'];

const argv = process.argv.slice(2);
const [work, buildDir, pluginDir, projectArg] = argv.slice(0, 4).map(a => path.resolve(a));
const model = argv[4] ?? 'opus';
const project = fs.realpathSync(projectArg);
const bin = path.join(buildDir, 'dist', 'bin.js');
fs.mkdirSync(work, { recursive: true });

const SETTINGS = JSON.stringify({ enabledPlugins: { 'excalidraw-architect@excalidraw-architect': false } });
// Shell commands that read. Git is allowed by subcommand, because `git -c …`
// or `git config` can run a program. `sed`, `rg` and `git grep` are left out:
// `sed -i` writes a file, and `rg --pre` and `git grep -O` run a program; the
// host has its own Grep. A prefix list cannot make the shell read-only (`git
// diff --output=<file>` still writes), so the project must be a throwaway
// clone and the prompt is fixed in this file.
const GIT_READS = ['log', 'show', 'diff', 'cat-file', 'merge-base', 'rev-parse', 'ls-tree', 'ls-files', 'status', 'blame'];
const TOOLS = [
  'Read', 'Grep', 'Glob', 'LS', 'Skill', 'ToolSearch', 'Agent',
  'mcp__plugin_excalidraw-architect_archdraw',
  ...GIT_READS.map(sub => `Bash(git ${sub}:*)`),
  'Bash(ls:*)', 'Bash(cat:*)', 'Bash(grep:*)', 'Bash(head:*)', 'Bash(tail:*)', 'Bash(wc:*)'
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const cli = (args, env = process.env) => spawnSync(process.execPath, [bin, ...args], { cwd: project, env, encoding: 'utf-8' });
const sessions = () => {
  try { return JSON.parse(cli(['session', 'list']).stdout).filter(s => s.projectRoot === project); } catch { return []; }
};
// The script ends every canvas session the project gains during the turn, so
// the project must be a throwaway clone nobody else draws in.
const live = sessions();
if (live.length > 0) {
  console.error(`${project} already has live canvas sessions (${live.map(s => s.session).join(', ')}). Use a throwaway clone nobody else draws in.`);
  process.exit(2);
}
const known = new Set();
const { sessionsDir } = await import(pathToFileURL(path.join(buildDir, 'dist', 'core', 'sessions.js')).href);
// A session is the host's only when its canvas server started after the host did.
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

fs.writeFileSync(path.join(work, 'prompt.txt'), PROMPT + '\n');
const out = fs.openSync(path.join(work, 'transcript.jsonl'), 'w');
const args = [
  '-p', PROMPT, '--model', model, '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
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

function readTranscript(file) {
  const calls = [];
  const refusals = [];
  let init = null;
  let final = null;
  for (const line of fs.readFileSync(file, 'utf-8').split('\n').filter(Boolean)) {
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.type === 'system' && msg.subtype === 'init') {
      init = {
        plugins: (msg.plugins ?? []).filter(p => p.name.includes('excalidraw')).map(p => p.path ?? p.name),
        model: msg.model
      };
    }
    for (const part of msg.message?.content ?? []) {
      if (part.type === 'tool_use') calls.push({ name: part.name, input: part.input });
      if (part.type === 'tool_result') {
        const text = typeof part.content === 'string' ? part.content : (part.content ?? []).map(c => c.text ?? '').join('\n');
        if (/Evidence check failed/.test(text)) refusals.push(text.slice(0, 1500));
      }
    }
    if (msg.type === 'result') final = msg.result;
  }
  const shell = calls.filter(c => c.name === 'Bash').map(c => c.input?.command ?? '');
  return {
    init,
    finalAnswer: final,
    toolCalls: calls.map(c => c.name),
    gitCommands: shell.filter(c => /\bgit\b/.test(c)),
    filesRead: calls.filter(c => c.name === 'Read').map(c => c.input?.file_path),
    resourcesRead: calls.filter(c => /get_resource/.test(c.name)).map(c => c.input),
    touchedPlanningNotes: calls.some(c => JSON.stringify(c.input ?? '').includes('.scratch')),
    canvasWrites: calls.filter(c => /batch_create_elements|create_element|update_element/.test(c.name)).length,
    evidenceRefusalsDuringTheTurn: refusals
  };
}

const api = async (url, method, route, body) => {
  const response = await fetch(`${url}${route}`, {
    method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json().catch(() => ({})) };
};
const elementsOf = async url => (await api(url, 'GET', '/api/elements')).json.elements ?? [];
const labelOf = (el, all) => el.label?.text ?? all.find(t => t.type === 'text' && t.containerId === el.id)?.text ?? el.text ?? null;
const evidenceOf = all => all.filter(el => el.evidence).map(el => ({ id: el.id, type: el.type, label: labelOf(el, all), evidence: el.evidence }));
const short = commit => (typeof commit === 'string' ? commit.slice(0, 7) : 'none');
const byQuote = list => Object.fromEntries(list.filter(e => e.evidence.tag === 'code').map(e => [e.evidence.quote, short(e.evidence.commit)]));

// How often the quote is in the file as a commit has it; the server's rule, redone with git alone.
function timesIn(commit, file, quote) {
  const shown = spawnSync('git', ['cat-file', 'blob', `${commit}:${file}`], { cwd: project, encoding: 'utf-8', maxBuffer: 64 * 1024 * 1024 });
  if (shown.status !== 0) return 0;
  const strip = text => text.replace(/\s+/g, '');
  const [haystack, needle] = [strip(shown.stdout), strip(quote)];
  let count = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + 1)) count++;
  return count;
}

const summary = { prompt: PROMPT, pluginDir, project, exit: code, seconds: Math.round((Date.now() - started) / 1000), opened, ...readTranscript(path.join(work, 'transcript.jsonl')), drawings: [] };

for (const s of opened) {
  const result = { session: s.session };
  // 1. As the agent wrote it.
  const written = await elementsOf(s.url);
  fs.writeFileSync(path.join(work, `scene-${s.session}.json`), JSON.stringify(written, null, 2));
  result.asWritten = evidenceOf(written);

  // 2. After the tab sends the whole scene back.
  const page = tabs.get(s.session);
  await page.reload();
  await page.waitForTimeout(4000);
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  const syncDone = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/api/elements/sync'), { timeout: 30000 });
  await syncButton.click();
  result.tabSyncStatus = (await syncDone).status();
  await page.waitForTimeout(1000);
  const afterSync = await elementsOf(s.url);
  result.afterTabSync = byQuote(evidenceOf(afterSync));

  await api(s.url, 'POST', '/api/viewport', { scrollToContent: true });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(work, `tab-${s.session}.png`) });
  for (const frame of afterSync.filter(el => el.type === 'frame')) {
    const exported = (await api(s.url, 'POST', '/api/export/image', { format: 'png', background: true, frame: frame.id })).json;
    if (exported.data) fs.writeFileSync(path.join(work, `frame-${s.session}-${frame.id}.png`), Buffer.from(exported.data, 'base64'));
  }
  const words = afterSync.flatMap(el => [el.type === 'text' ? el.text : null, el.label?.text ?? null]).filter(Boolean);
  fs.writeFileSync(path.join(work, `text-${s.session}.txt`), words.join('\n---\n') + '\n');

  // 3. Saved to a file, the session ended, the file opened in a new session.
  // The new session lives under a sandbox HOME, so it shares nothing with the first but the file.
  const drawing = path.join(work, `drawing-${s.session}.excalidraw`);
  const saved = cli(['export', '--out', drawing, '--force', '--session', s.session]);
  result.saved = saved.status === 0 && fs.existsSync(drawing);
  cli(['session', 'end', s.session]);
  result.firstSessionEnded = !sessions().some(live => live.session === s.session);

  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-12b-reopen-'));
  const env = { ...process.env, HOME: home, LOG_LEVEL: 'error' };
  delete env.PORT;
  try {
    const reopened = JSON.parse(cli(['session', 'start', '--project', project], env).stdout);
    const imported = cli(['import', drawing, '--session', reopened.session], env);
    let importJson = {};
    try { importJson = JSON.parse(imported.stdout); } catch { /* not JSON */ }
    result.reopen = { status: imported.status, staleEvidence: importJson.staleEvidence ?? imported.stderr.slice(0, 500) };
    const again = await elementsOf(reopened.url);
    result.afterReopen = byQuote(evidenceOf(again));
    result.describeAfterReopen = cli(['describe', '--session', reopened.session], env).stdout
      .split('\n').filter(line => line.includes('evidence: code')).map(line => line.trim().replace(/^\[[^\]]+\]/, '[…]'));

    // 4. Each evidence again with the other commit of the range.
    result.swapped = [];
    for (const item of evidenceOf(again).filter(e => e.evidence.tag === 'code' && RANGE.includes(e.evidence.commit))) {
      const other = RANGE.find(commit => commit !== item.evidence.commit);
      const res = await api(reopened.url, 'POST', '/api/elements/batch', {
        elements: [{ id: `swap-${result.swapped.length}`, type: 'rectangle', x: 4000, y: 4000 + 100 * result.swapped.length, width: 200, height: 60, evidence: { ...item.evidence, commit: other } }]
      });
      const times = timesIn(other, item.evidence.path, item.evidence.quote);
      result.swapped.push({
        label: item.label, quote: item.evidence.quote, wrote: short(item.evidence.commit), swappedTo: short(other),
        timesInSwappedCommit: times, status: res.status,
        asExpected: res.status === (times === 1 ? 200 : 400),
        reason: res.status === 200 ? undefined : (res.json.error ?? '').split('\n').find(line => line.startsWith('- '))?.replace(/quote ".*": /s, '')
      });
    }
    result.elementsAfterSwaps = (await elementsOf(reopened.url)).length - again.length;
    cli(['session', 'end', reopened.session], env);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
  summary.drawings.push(result);
}
await browser.close();
fs.writeFileSync(path.join(work, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({
  work, exit: code, seconds: summary.seconds, sessions: opened.length, canvasWrites: summary.canvasWrites,
  touchedPlanningNotes: summary.touchedPlanningNotes,
  commitsAsWritten: summary.drawings.map(d => d.asWritten.filter(e => e.evidence.tag === 'code').map(e => short(e.evidence.commit))),
  swapped: summary.drawings.map(d => (d.swapped ?? []).map(x => `${x.wrote}->${x.swappedTo}: ${x.status}${x.asExpected ? '' : ' UNEXPECTED'}`))
}));
