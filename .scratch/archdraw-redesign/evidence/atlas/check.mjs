// Run from the project root. Only the disposable clone gets an Atlas model and hooks.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const atlas = resolve('references/atlas');
const version = '27a0016ad1d03a32109870bbca4b4e952f572aa4';
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
assert.equal(git(atlas, 'rev-parse', 'HEAD'), '67528a00599ed5e5750969fcfd84012b5607bf7f');
assert.equal(git(atlas, 'status', '--porcelain', '--', 'skills/atlas'), '');
const repo = mkdtempSync(join(tmpdir(), 'archdraw-atlas-'));
const dir = join(repo, '.atlas');
const file = join(dir, 'atlas.html');
const model = {
  name: 'archdraw', source: false, editorUrl: false,
  root: { id: 'root', name: 'archdraw', kind: 'world', children: [
    { id: 'client', name: 'Client', paths: ['src/core/canvas-client.ts'] },
    { id: 'server', name: 'Server', paths: ['src/server.ts'] },
    { id: 'tab', name: 'Tab', paths: ['frontend/src/**'] },
    { id: 'parts', name: 'Drawing', children: [
      { id: 'legend', name: 'Legend', paths: ['src/core/legend.ts'] },
      { id: 'check', name: 'Check', paths: ['src/core/layout-check.ts'] },
    ] },
    { id: 'other', name: 'Other', paths: ['src/**'] },
  ] },
};
const run = (name, args, input) => execFileSync(process.execPath, [join(atlas, 'skills/atlas', name), ...args],
  { cwd: repo, input: JSON.stringify(input), encoding: 'utf8' });
const data = (html = readFileSync(file, 'utf8')) => JSON.parse(html.match(/const DATA=(.*?)<\/script>/s)[1].trim().replace(/;$/, ''));
function build() {
  const path = join(dir, 'model.json');
  writeFileSync(path, JSON.stringify(model));
  run('build.mjs', [path]);
  return data();
}
const hook = event => run('turn-hook.mjs', [event], { cwd: repo, session_id: 'probe', prompt: 'Inspect the canvas' });
const server = 'src/server.ts', client = 'src/core/canvas-client.ts', tab = 'frontend/src/App.tsx';
const edge = (map, from, to) => map.edges.find(e => e.s === 'f:' + from && e.t === 'f:' + to);

try {
  git(repo, 'init', '-q');
  git(repo, 'fetch', '-q', '--depth=18', process.cwd(), version);
  git(repo, 'checkout', '-q', '--detach', version);
  mkdirSync(dir);
  const initial = build();
  assert.ok(edge(initial, server, 'src/core/legend.ts'));
  assert.ok(edge(initial, server, 'src/core/layout-check.ts'));
  assert.ok(!edge(initial, client, server) && !edge(initial, server, tab));
  const commit = initial.history.commits.find(c => c.h.startsWith('50084a7'));
  console.log('50084a7', commit.files.map(f => f.p), 'off map', commit.out);
  assert.deepEqual(commit.files.map(f => f.p), ['src/core/legend.ts']);
  assert.equal(commit.out, 8);
  model.extensions = ['.ts', '.tsx', '.md', '.mjs'];
  model.root.children.push(
    { id: 'docs', name: 'Guides', paths: ['docs/**', 'plugin/**'] },
    { id: 'scripts', name: 'Scripts', paths: ['scripts/**'] },
  );
  const expanded = build().history.commits.find(c => c.h === commit.h);
  const expected = git(repo, 'diff', '--name-only', commit.h + '^', commit.h).split('\n');
  assert.deepEqual(expanded.files.map(f => f.p).sort(), expected);
  assert.equal(expanded.out, 0);
  console.log('Including docs, plugin and scripts:', expanded.files.length, 'on map');
  delete model.extensions;
  model.root.children.splice(-2);
  model.links = [{ from: client, to: server, label: 'HTTP' }, { from: server, to: tab, label: 'WebSocket' }];
  const linked = build();
  assert.deepEqual(edge(linked, client, server).l, ['HTTP']);
  assert.deepEqual(edge(linked, server, tab).l, ['WebSocket']);
  console.log('Imports detected. HTTP and WebSocket appear after explicit links.');

  const log = join(repo, '.git/atlas/turns.jsonl');
  hook('start');
  hook('stop');
  assert.equal(existsSync(log), false);
  hook('start');
  git(repo, 'restore', '--source=50084a7^', '--worktree', '--', 'src/core/legend.ts');
  hook('stop');
  assert.equal(git(repo, 'diff', '--cached', '--name-only'), '');
  assert.equal(readFileSync(log, 'utf8').trim().split('\n').length, 1);
  // The detached hook rewrites the HTML in place. Wait for a complete page.
  let turn;
  for (let i = 0; i < 100 && !turn; i++) {
    await delay(100);
    const html = readFileSync(file, 'utf8');
    if (html.trimEnd().endsWith('</html>')) [turn] = data(html).history.turns;
  }
  assert.ok(turn, 'Atlas did not finish rebuilding the page with the recorded turn');
  assert.equal(turn.s, 'Inspect the canvas');
  assert.deepEqual(turn.files.map(f => f.p), ['src/core/legend.ts']);
  console.log('No worktree change: no turn. External edit during the request:', turn.files[0].p);

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(6000);
    await page.route(/^https?:/, route => route.request().url() === 'https://cdn.jsdelivr.net/npm/elkjs@0.9.3/lib/elk.bundled.js'
      ? route.fulfill({ path: resolve('node_modules/elkjs/lib/elk.bundled.js'), contentType: 'application/javascript' })
      : route.abort());
    await page.goto(pathToFileURL(file).href);
    await page.locator('[data-id="parts"]').waitFor();
    const legend = page.locator('[data-id="f:src/core/legend.ts"]');
    assert.equal(await legend.count(), 0);
    await page.getByRole('button', { name: commit.s, exact: true }).click();
    await page.locator('#openChg').click();
    await legend.waitFor();
    assert.equal(await page.locator('[data-id="f:src/core/layout-check.ts"]').count(), 0);
    console.log('Open changes:', await page.locator('#capM').textContent(), 'legend visible, layout check folded');
  } finally { await browser.close(); }
} finally { rmSync(repo, { recursive: true, force: true }); }
