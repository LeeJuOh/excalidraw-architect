#!/usr/bin/env node
// Evidence check on agent writes (issue 07 slice A, ADR-0005). Drives the real
// build: a canvas session started by `dist/bin.js` for the REST and CLI cases,
// and `dist/index.js` over stdio for the MCP cases. HOME points at a sandbox so
// the session records do not touch the user's canvases.

import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path, { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const binPath = join(repoRoot, 'dist', 'bin.js');
const mcpPath = join(repoRoot, 'dist', 'index.js');
const { expandElementsForExport } = await import(pathToFileURL(join(repoRoot, 'dist', 'core', 'expand-elements.js')).href);
const { findEvidenceProblems } = await import(pathToFileURL(join(repoRoot, 'dist', 'core', 'evidence.js')).href);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-evidence-')));
const home = join(sandbox, 'home');
const sessionsDir = join(home, '.excalidraw-architect', 'sessions');
const project = join(sandbox, 'project');
const outside = join(sandbox, 'outside');
const elsewhere = join(sandbox, 'elsewhere');
for (const dir of [join(project, '.git'), join(project, 'src'), outside, elsewhere, home]) {
  fs.mkdirSync(dir, { recursive: true });
}

const ORDER_TS = [
  'export async function placeOrder(order) {',
  '\tconst receipt = await payment.charge(order.total,',
  '\t    order.card);',
  '  repository.save(order);',
  '  repository.save(receipt);',
  '  return receipt;',
  '}',
  ''
].join('\n');
fs.writeFileSync(join(project, 'src', 'order.ts'), ORDER_TS);

const baseEnv = { ...process.env, HOME: home, LOG_LEVEL: 'error' };
delete baseEnv.PORT;

function cli(args) {
  const result = spawnSync(process.execPath, [binPath, ...args], { cwd: elsewhere, env: baseEnv, encoding: 'utf-8' });
  let json;
  try { json = JSON.parse(result.stdout); } catch { /* not JSON */ }
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, json };
}

function cliOk(args) {
  const result = cli(args);
  assert.equal(result.status, 0, `${args.join(' ')} failed (${result.status}): ${result.stderr}`);
  return result.json;
}

const recordFiles = () => (fs.existsSync(sessionsDir) ? fs.readdirSync(sessionsDir).filter(f => f.endsWith('.json')) : []);

function endAll() {
  for (const file of recordFiles()) {
    try { process.kill(JSON.parse(fs.readFileSync(join(sessionsDir, file), 'utf-8')).pid, 'SIGKILL'); } catch { /* gone */ }
    fs.rmSync(join(sessionsDir, file), { force: true });
  }
}

// One MCP stdio process, talking 2025-era JSON-RPC.
class McpClient {
  constructor() {
    this.child = spawn(process.execPath, [mcpPath], { cwd: elsewhere, env: baseEnv, stdio: ['pipe', 'pipe', 'ignore'] });
    this.nextId = 1;
    this.pending = new Map();
    let buffer = '';
    this.child.stdout.on('data', chunk => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines.filter(l => l.trim())) {
        const message = JSON.parse(line);
        this.pending.get(message.id)?.(message);
        this.pending.delete(message.id);
      }
    });
  }

  request(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`MCP ${method} timed out`)), 20000);
      this.pending.set(id, message => { clearTimeout(timer); resolve(message); });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  async init() {
    await this.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'archdraw-evidence-test', version: '0.0.0' }
    });
    this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return this;
  }

  async call(name, args = {}) {
    const response = await this.request('tools/call', { name, arguments: args });
    assert.equal(response.error, undefined, `${name}: JSON-RPC error ${JSON.stringify(response.error)}`);
    return { isError: response.result.isError === true, text: response.result.content.map(c => c.text ?? '').join('\n') };
  }

  async callOk(name, args) {
    const result = await this.call(name, args);
    assert.equal(result.isError, false, `${name} failed: ${result.text}`);
    return result.text;
  }

  kill() {
    this.child.kill();
    return new Promise(resolve => this.child.once('exit', resolve));
  }
}

const session = cliOk(['session', 'start', '--project', project]).session;
const onCanvas = args => cli([...args, '--session', session]);
const port = JSON.parse(fs.readFileSync(join(sessionsDir, `${session}.json`), 'utf-8')).port;
const base = `http://127.0.0.1:${port}`;

async function api(method, route, body) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}

const clear = () => api('DELETE', '/api/elements/clear');
const all = async () => (await api('GET', '/api/elements')).json.elements;
const get = async id => (await api('GET', `/api/elements/${id}`)).json.element;
const batch = elements => api('POST', '/api/elements/batch', { elements });

const box = (id, x, extra = {}) => ({ id, type: 'rectangle', x, y: 0, width: 200, height: 60, ...extra });
const code = (quote, file = 'src/order.ts') => ({ tag: 'code', path: file, quote });
const arrow = (id, evidence, extra = {}) => ({
  id, type: 'arrow', x: 200, y: 30, points: [[0, 0], [120, 0]],
  start: { id: 'order' }, end: { id: 'payment' }, evidence, ...extra
});
const twoBoxes = () => [box('order', 0), box('payment', 320)];

// ---- a project that is a real repository, for evidence that names a commit ----
// Two commits: `before` restores a snapshot by clearing the canvas first, and
// `after` drops that call. Clearing on request stays in both, so
// `await clearCanvas();` is in the file twice before and once after.

const RESTORE_BEFORE = [
  'export async function restoreSnapshot(snapshot) {',
  '  await clearCanvas();',
  '  const restored = await batchCreate(snapshot.elements, { copy: true });',
  '  return restored;',
  '}',
  'export async function clearOnRequest() {',
  '  await clearCanvas();',
  '}',
  ''
].join('\n');
const RESTORE_AFTER = [
  'export async function restoreSnapshot(snapshot) {',
  '  const restored = await batchCreate(snapshot.elements, { copy: true, replace: true });',
  '  return restored;',
  '}',
  'export async function clearOnRequest() {',
  '  await clearCanvas();',
  '}',
  ''
].join('\n');
const CLEAR_THEN_RESTORE = 'await clearCanvas();\n  const restored = await batchCreate(snapshot.elements, { copy: true });';
const RESTORE_WITH_REPLACE = 'const restored = await batchCreate(snapshot.elements, { copy: true, replace: true });';

const repo = join(sandbox, 'repo');
const app = join(repo, 'app');
const restoreFile = join(repo, 'src', 'restore.ts');
// The user's git settings (signing, hooks, a default branch name) stay out.
const gitEnv = {
  ...baseEnv,
  GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'archdraw test', GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'archdraw test', GIT_COMMITTER_EMAIL: 'test@example.invalid'
};

function git(...args) {
  const result = spawnSync('git', args, { cwd: repo, env: gitEnv, encoding: 'utf-8' });
  assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
  return result.stdout.trim();
}

function commitAll(message) {
  git('add', '-A');
  git('commit', '--quiet', '-m', message);
  return git('rev-parse', 'HEAD');
}

fs.mkdirSync(join(repo, 'src'), { recursive: true });
fs.mkdirSync(join(app, 'src'), { recursive: true });
git('init', '--quiet', '-b', 'main');
fs.writeFileSync(restoreFile, RESTORE_BEFORE);
fs.writeFileSync(join(repo, 'src', 'gone.ts'), 'export const legacy = oldQueue.push(job);\n');
fs.symlinkSync('restore.ts', join(repo, 'src', 'link.ts'));
fs.writeFileSync(join(repo, 'top.ts'), 'export const top = payment.charge(top);\n');
fs.writeFileSync(join(app, 'src', 'inner.ts'), 'export const inner = cache.get(key);\n');
const before = commitAll('restore clears the canvas first');
fs.writeFileSync(restoreFile, RESTORE_AFTER);
fs.rmSync(join(repo, 'src', 'gone.ts'));
const after = commitAll('restore replaces in one call');

function canvasOf(projectRoot) {
  const key = cliOk(['session', 'start', '--project', projectRoot]).session;
  const url = `http://127.0.0.1:${JSON.parse(fs.readFileSync(join(sessionsDir, `${key}.json`), 'utf-8')).port}`;
  const call = async (method, route, body) => {
    const response = await fetch(`${url}${route}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, json: await response.json() };
  };
  return {
    key,
    api: call,
    cli: args => cli([...args, '--session', key]),
    clear: () => call('DELETE', '/api/elements/clear'),
    all: async () => (await call('GET', '/api/elements')).json.elements,
    get: async id => (await call('GET', `/api/elements/${id}`)).json.element,
    batch: elements => call('POST', '/api/elements/batch', { elements })
  };
}

const inRepo = canvasOf(repo);
const at = (commit, quote, file = 'src/restore.ts') => ({ tag: 'code', path: file, quote, commit });

// The refusal names the element, path, quote and reason, and gives exactly the
// two ways out: a correct quote, or no code evidence and a solid line marked
// `unknown:` (canvas guide: dashed means asynchronous, never a guess).
function assertRefusal(error, { id, file, quote, reason }) {
  assert.match(error, new RegExp(id));
  assert.ok(error.includes(file), `error names the path ${file}: ${error}`);
  assert.ok(error.includes(quote), `error names the quote ${quote}: ${error}`);
  assert.match(error, reason);
  assert.match(error, /quote/i);
  assert.match(error, /unknown:/, 'the refusal points at the unknown: mark');
  assert.match(error, /solid/i, 'the refusal keeps the line solid');
  assert.doesNotMatch(error, /dashed|inferred/i, 'no hint to draw a guess dashed');
  assert.doesNotMatch(error, /design/i, 'no hint to switch the tag to design');
}

// ---- cases ----

async function codeArrowWithOneMatchIsCreatedAsDrawn() {
  const evidence = code('payment.charge(order.total,');
  const res = await batch([...twoBoxes(), arrow('pay', evidence)]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const stored = await get('pay');
  assert.deepEqual(stored.evidence, evidence);
  assert.equal(stored.strokeStyle, undefined, 'the server does not restyle the line');
}

async function missingQuoteRejectsAndCreatesNothing() {
  const res = await batch([...twoBoxes(), arrow('pay', code('payment.refund('))]);
  assert.equal(res.status, 400, JSON.stringify(res.json));
  assertRefusal(res.json.error, { id: 'pay', file: 'src/order.ts', quote: 'payment.refund(', reason: /not (found )?in the file/i });
  assert.equal((await all()).length, 0, 'nothing created, not even the boxes');
}

async function repeatedQuoteRejectsUntilNarrowed() {
  const res = await batch([...twoBoxes(), arrow('save', code('repository.save('))]);
  assert.equal(res.status, 400, JSON.stringify(res.json));
  assertRefusal(res.json.error, { id: 'save', file: 'src/order.ts', quote: 'repository.save(', reason: /2 times/ });
  assert.match(res.json.error, /narrow it to one place/);
  assert.equal((await all()).length, 0);

  const narrowed = await batch([...twoBoxes(), arrow('save', code('repository.save(order)'))]);
  assert.equal(narrowed.status, 200, JSON.stringify(narrowed.json));
}

async function whitespaceDifferencesAndLineBreaksMatch() {
  const res = await batch([
    ...twoBoxes(),
    // The file has a tab, a line break and four spaces inside this call.
    arrow('spaced', code('const receipt = await payment.charge(order.total, order.card);')),
    arrow('multi', code('repository.save(order);\n    repository.save(receipt);'), { y: 50 }),
    // Agents often join a multi-line call into one line with no space at the break.
    arrow('joined', code('payment.charge(order.total,order.card);'), { y: 100 })
  ]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
}

async function badShapesAreRefused() {
  for (const [label, evidence, reason] of [
    ['code without path', { tag: 'code', quote: 'payment.charge(' }, /needs a path/],
    ['code without quote', { tag: 'code', path: 'src/order.ts' }, /needs a quote/],
    ['old line form', { tag: 'code', path: 'src/order.ts', line: 2 }, /needs a quote/],
    ['unknown tag', { tag: 'guess', path: 'src/order.ts', quote: 'payment.charge(' }, /tag must be one of code, design, log/],
    ['Korean tag', { tag: '코드', path: 'src/order.ts', quote: 'payment.charge(' }, /tag must be one of/],
    ['quote not a string', { tag: 'code', path: 'src/order.ts', quote: 42 }, /quote must be a string/],
    ['path not a string', { tag: 'log', path: ['a'] }, /path must be a string/],
    ['not an object', 'src/order.ts:2', /must be an object/]
  ]) {
    const res = await batch([...twoBoxes(), arrow('bad', evidence)]);
    assert.equal(res.status, 400, `${label}: ${JSON.stringify(res.json)}`);
    assert.match(res.json.error, reason, label);
  }
  assert.equal((await all()).length, 0);
}

async function pathsOutsideTheProjectAreRefused() {
  fs.writeFileSync(join(outside, 'secret.ts'), 'payment.charge(secret)\n');
  fs.writeFileSync(join(project, '.git', 'config'), 'payment.charge(git)\n');
  fs.symlinkSync(join(outside, 'secret.ts'), join(project, 'src', 'linked.ts'));
  fs.symlinkSync(join(project, '.git'), join(project, 'gitlink'));
  for (const [label, file, reason] of [
    ['absolute', join(outside, 'secret.ts'), /relative to the project root/],
    ['dot dot', '../outside/secret.ts', /inside the project root/],
    ['dot dot in the middle', 'src/../../outside/secret.ts', /inside the project root/],
    ['.git', '.git/config', /\.git/],
    ['.git in other case', '.GIT/config', /\.git/],
    ['the project root itself', '.', /not a file/],
    ['link to outside', 'src/linked.ts', /link to outside/],
    ['link into .git', 'gitlink/config', /\.git/],
    ['missing file', 'src/nope.ts', /does not exist/]
  ]) {
    const quote = 'payment.charge(';
    const res = await batch([...twoBoxes(), arrow('bad', code(quote, file))]);
    assert.equal(res.status, 400, `${label}: ${JSON.stringify(res.json)}`);
    assertRefusal(res.json.error, { id: 'bad', file, quote, reason });
  }
  assert.equal((await all()).length, 0);

  // A name that only starts with two dots is inside the project.
  fs.mkdirSync(join(project, '..notes'));
  fs.writeFileSync(join(project, '..notes', 'plan.ts'), 'payment.charge(plan)\n');
  const dotted = await batch([...twoBoxes(), arrow('ok', code('payment.charge(plan)', '..notes/plan.ts'))]);
  assert.equal(dotted.status, 200, JSON.stringify(dotted.json));
}

async function oneBadInABatchRefusesAllAndListsEveryBadOne() {
  const res = await batch([
    ...twoBoxes(),
    arrow('good', code('payment.charge(order.total,')),
    arrow('bad1', code('payment.refund('), { y: 50 }),
    arrow('bad2', code('repository.save('), { y: 70 })
  ]);
  assert.equal(res.status, 400, JSON.stringify(res.json));
  assert.match(res.json.error, /bad1[^\n]*not in the file/);
  assert.match(res.json.error, /bad2[^\n]*2 times/);
  assert.doesNotMatch(res.json.error, /\bgood\b/);
  assert.equal((await all()).length, 0);

  const single = await api('POST', '/api/elements', box('lonely', 0, { evidence: code('payment.refund(') }));
  assert.equal(single.status, 400);
  assertRefusal(single.json.error, { id: 'lonely', file: 'src/order.ts', quote: 'payment.refund(', reason: /not in the file/ });
  assert.equal((await all()).length, 0);
}

async function codeBoxFollowsTheSameRule() {
  const bad = await batch([box('svc', 0, { label: { text: 'Order service' }, evidence: code('function cancelOrder(') })]);
  assert.equal(bad.status, 400, JSON.stringify(bad.json));
  assertRefusal(bad.json.error, { id: 'svc', file: 'src/order.ts', quote: 'function cancelOrder(', reason: /not in the file/ });
  const ok = await batch([box('svc', 0, { label: { text: 'Order service' }, evidence: code('function placeOrder(') })]);
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
}

async function theServerKeepsTheShape() {
  const drawn = {
    strokeStyle: 'dashed',
    label: { text: 'inferred: calls?' },
    evidence: code('payment.charge(order.total,')
  };
  const res = await batch([...twoBoxes(), arrow('guess', drawn.evidence, drawn)]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  const stored = await get('guess');
  assert.equal(stored.strokeStyle, 'dashed', 'valid evidence does not turn the inferred line solid');
  assert.equal(stored.label.text, 'inferred: calls?');
  assert.equal((await all()).length, 3, 'no extra marker element');
}

async function unrelatedButPresentTextPasses() {
  // "return receipt" says nothing about order -> payment; the server does not judge meaning.
  const res = await batch([...twoBoxes(), arrow('pay', code('return receipt;'))]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
}

async function designAndLogAreRecordedUnchecked() {
  const res = await batch([
    ...twoBoxes(),
    arrow('plan', { tag: 'design' }),
    arrow('seen', { tag: 'log', path: 'logs/not-there.log', quote: 'nowhere at all' }, { y: 50 })
  ]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.deepEqual((await get('plan')).evidence, { tag: 'design' });
  assert.equal((await get('seen')).evidence.tag, 'log');
}

// Tags are element data: describe shows them, the drawn scene does not.
async function describeShowsTagsTheSceneDoesNotDraw() {
  const res = await batch([
    ...twoBoxes(),
    arrow('pay', code('payment.charge(order.total,')),
    arrow('plan', { tag: 'design' }, { y: 50 })
  ]);
  assert.equal(res.status, 200, JSON.stringify(res.json));

  const described = onCanvas(['describe']);
  assert.equal(described.status, 0, described.stderr);
  assert.match(described.stdout, /\[pay\] arrow.*evidence: code src\/order\.ts "payment\.charge\(order\.total,"/);
  assert.match(described.stdout, /\[plan\] arrow.*evidence: design/);

  const drawn = expandElementsForExport(await all());
  const texts = drawn.filter(el => el.type === 'text').map(el => el.text ?? '').join('\n');
  for (const word of ['src/order.ts', 'payment.charge', 'design']) {
    assert.ok(!texts.includes(word), `no drawn text carries ${word}: ${texts}`);
  }
}

async function untaggedElementsBehaveAsBefore() {
  const res = await batch([...twoBoxes(), arrow('plain', undefined), box('nulled', 640, { evidence: null })]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal('evidence' in (await get('plain')), false);
}

async function updateChecksOnlyWhenEvidenceIsWritten() {
  await batch([...twoBoxes(), arrow('pay', code('payment.charge(order.total,'))]);
  const before = await get('pay');

  const bad = await api('PUT', '/api/elements/pay', { evidence: code('payment.refund('), strokeColor: '#e03131' });
  assert.equal(bad.status, 400, JSON.stringify(bad.json));
  assertRefusal(bad.json.error, { id: 'pay', file: 'src/order.ts', quote: 'payment.refund(', reason: /not in the file/ });
  assert.deepEqual(await get('pay'), before, 'the element is as it was');

  // The evidence went stale in the file; a position-only write is not checked.
  const file = join(project, 'src', 'order.ts');
  fs.writeFileSync(file, ORDER_TS.replace('payment.charge', 'payment.capture'));
  try {
    const moved = await api('PUT', '/api/elements/pay', { y: 90 });
    assert.equal(moved.status, 200, JSON.stringify(moved.json));
    const rewritten = await api('PUT', '/api/elements/pay', { evidence: before.evidence });
    assert.equal(rewritten.status, 400, 'rewriting the same stale evidence is checked');
    const fixed = await api('PUT', '/api/elements/pay', { evidence: code('payment.capture(order.total,') });
    assert.equal(fixed.status, 200, JSON.stringify(fixed.json));
    const removed = await api('PUT', '/api/elements/pay', { evidence: null, strokeStyle: 'dashed' });
    assert.equal(removed.status, 200, JSON.stringify(removed.json));
  } finally {
    fs.writeFileSync(file, ORDER_TS);
  }
}

// The same writes through MCP and through the CLI end the same way: stored as
// sent when the quote is there once, refused with the same reasons when not.
async function mcpAndCliGiveTheSameResult() {
  const good = code('payment.charge(order.total,');
  const bad = code('payment.refund(');
  const file = join(sandbox, 'elements.json');
  const mcp = await new McpClient().init();
  try {
    await mcp.callOk('session_attach', { key: session });

    // create
    const mcpCreated = await mcp.callOk('create_element', box('m1', 0, { evidence: good }));
    assert.match(mcpCreated, /"quote": "payment\.charge\(order\.total,"/);
    const cliCreated = onCanvas(['add', '--one', JSON.stringify(box('c1', 320, { evidence: good }))]);
    assert.equal(cliCreated.status, 0, cliCreated.stderr);
    assert.deepEqual((await get('m1')).evidence, (await get('c1')).evidence);

    const mcpRefused = await mcp.call('create_element', box('m2', 0, { evidence: bad }));
    assert.equal(mcpRefused.isError, true);
    assertRefusal(mcpRefused.text, { id: 'm2', file: 'src/order.ts', quote: 'payment.refund(', reason: /not in the file/ });
    const cliRefused = onCanvas(['add', '--one', JSON.stringify(box('c2', 0, { evidence: bad }))]);
    assert.notEqual(cliRefused.status, 0);
    assertRefusal(cliRefused.stderr, { id: 'c2', file: 'src/order.ts', quote: 'payment.refund(', reason: /not in the file/ });

    // batch / apply
    const mixed = prefix => [box(`${prefix}ok`, 0, { evidence: good }), box(`${prefix}bad`, 320, { evidence: bad })];
    const mcpBatch = await mcp.call('batch_create_elements', { elements: mixed('mb') });
    assert.equal(mcpBatch.isError, true);
    assert.match(mcpBatch.text, /mbbad[^\n]*not in the file/);
    fs.writeFileSync(file, JSON.stringify({ create: mixed('cb') }));
    const cliApply = onCanvas(['apply', file]);
    assert.notEqual(cliApply.status, 0);
    assert.match(cliApply.stderr, /cbbad[^\n]*not in the file/);
    assert.deepEqual((await all()).map(el => el.id).sort(), ['c1', 'm1'], 'neither batch created anything');

    // update
    const mcpUpdate = await mcp.call('update_element', { id: 'm1', evidence: bad });
    assert.equal(mcpUpdate.isError, true);
    assert.match(mcpUpdate.text, /m1[^\n]*not in the file/);
    const cliUpdate = onCanvas(['update', 'c1', '--set', JSON.stringify({ evidence: bad })]);
    assert.notEqual(cliUpdate.status, 0);
    assert.match(cliUpdate.stderr, /c1[^\n]*not in the file/);
    fs.writeFileSync(file, JSON.stringify({ update: [{ id: 'c1', evidence: bad }] }));
    const cliApplyUpdate = onCanvas(['apply', file]);
    assert.notEqual(cliApplyUpdate.status, 0);
    assert.match(cliApplyUpdate.stderr, /c1[^\n]*not in the file/);
    assert.deepEqual((await get('m1')).evidence, good);
    assert.deepEqual((await get('c1')).evidence, good);

    // A position-only update after the code changed is not checked on either path.
    const orderFile = join(project, 'src', 'order.ts');
    fs.writeFileSync(orderFile, '// emptied\n');
    try {
      await mcp.callOk('update_element', { id: 'm1', x: 40 });
      const moved = onCanvas(['update', 'c1', '--set', JSON.stringify({ x: 360 })]);
      assert.equal(moved.status, 0, moved.stderr);
    } finally {
      fs.writeFileSync(orderFile, ORDER_TS);
    }
  } finally {
    await mcp.kill();
  }
}

const STALE_HEADER = /^Evidence no longer checks out for 1 element\(s\); they were placed as saved:\n/;

function staleLine(id) {
  return new RegExp(`^- arrow ${id}, path "src/order\\.ts", quote "payment\\.charge\\(order\\.total,": the quote is not in the file$`, 'm');
}

function assertCliStale(json, id) {
  assert.deepEqual(Object.keys(json).slice(0, 2), ['success', 'staleEvidence'], 'the list comes first');
  assert.deepEqual(json.staleEvidence, [{
    id, type: 'arrow', path: 'src/order.ts', quote: 'payment.charge(order.total,', reason: 'the quote is not in the file'
  }]);
}

// The list opens the text, before anything else the tool reports.
function assertMcpStale(text, id) {
  assert.match(text, STALE_HEADER);
  const block = text.split('\n\n')[0];
  assert.match(block, staleLine(id));
  assert.doesNotMatch(block, /keep/, 'evidence that still matches is not listed');
}

// A restore, an import or a duplicate keeps what was saved even when its code
// evidence has gone stale, and lists the stale elements (decisions 7 and 10).
async function restoreAndImportAreNotRefused() {
  await batch([
    ...twoBoxes(),
    arrow('pay', code('payment.charge(order.total,')),
    arrow('keep', code('repository.save(order);'), { y: 50 })
  ]);
  assert.equal(onCanvas(['snapshot', 'save', 'before-change', '--force']).status, 0);
  const scene = join(sandbox, 'saved.excalidraw');
  fs.writeFileSync(scene, JSON.stringify({ type: 'excalidraw', version: 2, elements: await all() }));

  const orderFile = join(project, 'src', 'order.ts');
  fs.writeFileSync(orderFile, '// payment moved elsewhere\nrepository.save(order);\n');
  const mcp = await new McpClient().init();
  try {
    await mcp.callOk('session_attach', { key: session });

    const cliRestored = onCanvas(['snapshot', 'restore', 'before-change']);
    assert.equal(cliRestored.status, 0, cliRestored.stderr);
    assertCliStale(cliRestored.json, 'pay');
    assert.deepEqual((await get('pay')).evidence, code('payment.charge(order.total,'));

    assertMcpStale(await mcp.callOk('restore_snapshot', { name: 'before-change' }), 'pay');
    assert.equal((await get('pay')).evidence.quote, 'payment.charge(order.total,');

    // The listed id is the one the copy got, not the original's.
    const newPayCopy = async run => {
      const before = new Set((await all()).map(el => el.id));
      const result = await run();
      const copies = (await all()).filter(el => !before.has(el.id) && el.evidence?.quote === 'payment.charge(order.total,');
      assert.equal(copies.length, 1, 'one copy of the stale arrow');
      return { result, id: copies[0].id };
    };

    // A duplicate copies evidence the agent did not write in that request (decision 2).
    const cliCopied = await newPayCopy(() => onCanvas(['arrange', 'duplicate', '--ids', 'pay,keep']));
    assert.equal(cliCopied.result.status, 0, cliCopied.result.stderr);
    assertCliStale(cliCopied.result.json, cliCopied.id);
    const mcpCopied = await newPayCopy(() => mcp.callOk('duplicate_elements', { elementIds: ['pay', 'keep'] }));
    assertMcpStale(mcpCopied.result, mcpCopied.id);

    await clear();
    const cliImported = await newPayCopy(() => onCanvas(['import', scene]));
    assert.equal(cliImported.result.status, 0, cliImported.result.stderr);
    assertCliStale(cliImported.result.json, cliImported.id);
    const mcpImported = await newPayCopy(() => mcp.callOk('import_scene', { filePath: scene }));
    assertMcpStale(mcpImported.result, mcpImported.id);
    const arrows = (await all()).filter(el => el.type === 'arrow');
    assert.equal(arrows.length, 4, 'both imports landed');
  } finally {
    fs.writeFileSync(orderFile, ORDER_TS);
    await mcp.kill();
  }
}

// ---- evidence that names a commit ----

async function removedAndChangedCodeEachPassAtTheirOwnCommit() {
  const res = await inRepo.batch([
    ...twoBoxes(),
    arrow('removed', at(before.slice(0, 7), CLEAR_THEN_RESTORE)),
    arrow('changed', at(after, RESTORE_WITH_REPLACE), { y: 50 })
  ]);
  assert.equal(res.status, 200, JSON.stringify(res.json));
  // Stored with the full hash, so the two stay apart however the repository grows.
  assert.deepEqual((await inRepo.get('removed')).evidence, at(before, CLEAR_THEN_RESTORE));
  assert.deepEqual((await inRepo.get('changed')).evidence, at(after, RESTORE_WITH_REPLACE));

  const described = inRepo.cli(['describe']);
  assert.equal(described.status, 0, described.stderr);
  assert.match(described.stdout, new RegExp(`\\[removed\\] arrow.*evidence: code src/restore\\.ts "await clearCanvas\\(\\);.*" at ${before}( \\||$)`, 'm'));
  assert.match(described.stdout, new RegExp(`\\[changed\\] arrow.*evidence: code src/restore\\.ts "const restored.*" at ${after}( \\||$)`, 'm'));

  // The tab sends the scene back without evidence; the server keeps each one's own.
  const fromTab = (await inRepo.all()).map(({ evidence: _evidence, ...element }) => element);
  const synced = await inRepo.api('POST', '/api/elements/sync', { elements: fromTab, timestamp: new Date().toISOString() });
  assert.equal(synced.status, 200, JSON.stringify(synced.json));
  assert.deepEqual((await inRepo.get('removed')).evidence, at(before, CLEAR_THEN_RESTORE));
  assert.deepEqual((await inRepo.get('changed')).evidence, at(after, RESTORE_WITH_REPLACE));
}

async function swappedCommitsRefuseTheWholeWrite() {
  const res = await inRepo.batch([
    ...twoBoxes(),
    arrow('removed', at(after, CLEAR_THEN_RESTORE)),
    arrow('changed', at(before, RESTORE_WITH_REPLACE), { y: 50 })
  ]);
  assert.equal(res.status, 400, JSON.stringify(res.json));
  assertRefusal(res.json.error, { id: 'removed', file: 'src/restore.ts', quote: 'await clearCanvas();', reason: /not in the file at that commit/ });
  assert.match(res.json.error, new RegExp(`removed[^\\n]*commit "${after}"[^\\n]*not in the file at that commit`));
  assert.match(res.json.error, new RegExp(`changed[^\\n]*commit "${before}"[^\\n]*not in the file at that commit`));
  assert.match(res.json.error, /never from the file as it is now/);
  assert.equal((await inRepo.all()).length, 0, 'nothing created, not even the boxes');

  // One right and one swapped: still nothing.
  const mixed = await inRepo.batch([
    ...twoBoxes(),
    arrow('removed', at(before, CLEAR_THEN_RESTORE)),
    arrow('changed', at(before, RESTORE_WITH_REPLACE), { y: 50 })
  ]);
  assert.equal(mixed.status, 400, JSON.stringify(mixed.json));
  assert.doesNotMatch(mixed.json.error, /arrow removed/);
  assert.equal((await inRepo.all()).length, 0);
}

async function aQuoteIsCountedInTheNamedCommitOnly() {
  const clearOnly = 'await clearCanvas();';
  const twice = await inRepo.batch([...twoBoxes(), arrow('clear', at(before, clearOnly))]);
  assert.equal(twice.status, 400, JSON.stringify(twice.json));
  assertRefusal(twice.json.error, { id: 'clear', file: 'src/restore.ts', quote: clearOnly, reason: /2 times at that commit/ });
  assert.equal((await inRepo.all()).length, 0);

  const once = await inRepo.batch([...twoBoxes(), arrow('clear', at(after, clearOnly)), arrow('now', code(clearOnly, 'src/restore.ts'), { y: 50 })]);
  assert.equal(once.status, 200, JSON.stringify(once.json));
}

async function aCommitThatIsNotInTheCloneCannotBeChecked() {
  // The quote is in the file as it is now. That does not stand in for the commit.
  // The last one is a real hash with more digits after it than a hash has.
  for (const missing of ['f'.repeat(40), '0123abc', `${after}${'0'.repeat(24)}`]) {
    const res = await inRepo.batch([...twoBoxes(), arrow('lost', at(missing, RESTORE_WITH_REPLACE))]);
    assert.equal(res.status, 400, `${missing}: ${JSON.stringify(res.json)}`);
    assertRefusal(res.json.error, {
      id: 'lost', file: 'src/restore.ts', quote: RESTORE_WITH_REPLACE,
      reason: new RegExp(`cannot be checked: commit ${missing} is not in this clone`)
    });
  }
  assert.equal((await inRepo.all()).length, 0);
}

async function onlyAHashNamesACommit() {
  for (const name of ['HEAD', 'main', 'HEAD~1', 'v1.0', after.slice(0, 6), `${after}^`, '--output=x', '']) {
    const res = await inRepo.batch([...twoBoxes(), arrow('named', at(name, RESTORE_WITH_REPLACE))]);
    assert.equal(res.status, 400, `${name}: ${JSON.stringify(res.json)}`);
    assert.match(res.json.error, /commit must be a commit hash of 7 or more hex digits, not a branch, a tag or HEAD/, name);
  }
  const notText = await inRepo.batch([...twoBoxes(), arrow('named', at(42, RESTORE_WITH_REPLACE))]);
  assert.match(notText.json.error, /commit must be a string/);
  const design = await inRepo.batch([...twoBoxes(), arrow('plan', { tag: 'design', commit: after })]);
  assert.match(design.json.error, /only code evidence takes a commit/);
  assert.equal((await inRepo.all()).length, 0);
}

// The digits name a commit object and nothing else: not a branch or a tag that
// is called the same, not a tag object, not an object `git replace` swapped in.
async function onlyTheCommitObjectItselfIsRead() {
  const refused = async (label, commit, reason) => {
    const res = await inRepo.batch([...twoBoxes(), arrow('other', at(commit, RESTORE_WITH_REPLACE))]);
    assert.equal(res.status, 400, `${label}: ${JSON.stringify(res.json)}`);
    assert.match(res.json.error, reason, label);
  };
  const absent = 'deadbeef';
  const tag = (git('tag', '-a', 'v-after', '-m', 'after', after), git('rev-parse', 'v-after'));
  git('branch', before.slice(0, 7), after);
  git('branch', absent, after);
  git('replace', before, after);
  try {
    await refused('a branch named like the start of the hash', before.slice(0, 7), /not in the file at that commit/);
    await refused('a branch whose name is hex digits', absent, /cannot be checked: commit deadbeef is not in this clone/);
    await refused('the hash of a tag object', tag, new RegExp(`cannot be checked: commit ${tag} is not in this clone`));
    await refused('a commit that git replace points elsewhere', before, /not in the file at that commit/);
    assert.equal((await inRepo.all()).length, 0);
  } finally {
    git('replace', '-d', before);
    git('branch', '-D', before.slice(0, 7), absent);
    git('tag', '-d', 'v-after');
  }
}

async function aFileDeletedSinceIsReadFromItsCommit() {
  const quote = 'oldQueue.push(job)';
  const then = await inRepo.batch([...twoBoxes(), arrow('queue', at(before, quote, 'src/gone.ts'))]);
  assert.equal(then.status, 200, JSON.stringify(then.json));
  await inRepo.clear();

  const now = await inRepo.batch([...twoBoxes(), arrow('queue', code(quote, 'src/gone.ts'))]);
  assert.match(now.json.error, /the file does not exist/);
  const later = await inRepo.batch([...twoBoxes(), arrow('queue', at(after, quote, 'src/gone.ts'))]);
  assert.equal(later.status, 400, JSON.stringify(later.json));
  assertRefusal(later.json.error, { id: 'queue', file: 'src/gone.ts', quote, reason: /the file is not in that commit/ });
  assert.equal((await inRepo.all()).length, 0);
}

async function pathLimitsHoldWithACommit() {
  for (const [label, file, reason] of [
    ['absolute', restoreFile, /relative to the project root/],
    ['dot dot', '../repo/src/restore.ts', /inside the project root/],
    ['.git', '.git/config', /\.git/],
    ['.git in other case', '.GIT/HEAD', /\.git/],
    ['a folder', 'src', /not a file in that commit/],
    ['a folder with a slash', 'src/', /not a file in that commit/],
    ['a folder with a dot', 'src/.', /not a file in that commit/],
    ['a folder with two slashes', 'src//', /not a file in that commit/],
    ['a file with a slash', 'src/restore.ts/', /not a file in that commit/],
    ['a file with a slash and a dot', 'src/restore.ts/.', /not a file in that commit/],
    ['a file with two of them', 'src/restore.ts/./.', /not a file in that commit/],
    ['the project root', '.', /not a file in that commit/],
    ['a link', 'src/link.ts', /a link in that commit/],
    ['missing file', 'src/nope.ts', /the file is not in that commit/]
  ]) {
    const quote = 'await clearCanvas();';
    const res = await inRepo.batch([...twoBoxes(), arrow('bad', at(before, quote, file))]);
    assert.equal(res.status, 400, `${label}: ${JSON.stringify(res.json)}`);
    assertRefusal(res.json.error, { id: 'bad', file, quote, reason });
  }
  assert.equal((await inRepo.all()).length, 0);
}

async function uncommittedEditsAreReadOnlyWithoutACommit() {
  const edited = '{ copy: true, replace: true, quiet: true }';
  fs.writeFileSync(restoreFile, RESTORE_AFTER.replace('{ copy: true, replace: true }', edited));
  try {
    const res = await inRepo.batch([
      ...twoBoxes(),
      arrow('editing', code(edited, 'src/restore.ts')),
      // The commit keeps its text while the file on disk moves on.
      arrow('committed', at(after, RESTORE_WITH_REPLACE), { y: 50 })
    ]);
    assert.equal(res.status, 200, JSON.stringify(res.json));
    await inRepo.clear();

    const notCommitted = await inRepo.batch([...twoBoxes(), arrow('editing', at(after, edited))]);
    assert.match(notCommitted.json.error, /not in the file at that commit/);
    const notOnDisk = await inRepo.batch([...twoBoxes(), arrow('committed', code(RESTORE_WITH_REPLACE, 'src/restore.ts'))]);
    assert.match(notOnDisk.json.error, /the quote is not in the file$/m);
    assert.equal((await inRepo.all()).length, 0);
  } finally {
    fs.writeFileSync(restoreFile, RESTORE_AFTER);
  }
}

async function updateChecksTheNamedCommit() {
  await inRepo.batch([...twoBoxes(), arrow('call', at(before, CLEAR_THEN_RESTORE))]);
  const stored = await inRepo.get('call');

  const swapped = await inRepo.api('PUT', '/api/elements/call', { evidence: at(after, CLEAR_THEN_RESTORE), strokeColor: '#e03131' });
  assert.equal(swapped.status, 400, JSON.stringify(swapped.json));
  assertRefusal(swapped.json.error, { id: 'call', file: 'src/restore.ts', quote: 'await clearCanvas();', reason: /not in the file at that commit/ });
  assert.deepEqual(await inRepo.get('call'), stored, 'the element is as it was');

  const changed = await inRepo.api('PUT', '/api/elements/call', { evidence: at(after.slice(0, 8), RESTORE_WITH_REPLACE) });
  assert.equal(changed.status, 200, JSON.stringify(changed.json));
  assert.equal((await inRepo.get('call')).evidence.commit, after);
  const moved = await inRepo.api('PUT', '/api/elements/call', { y: 90 });
  assert.equal(moved.status, 200, JSON.stringify(moved.json));
}

// `session start` takes the folder that holds `.git` as the project root, but a
// canvas server started by hand can be given a folder inside the repository. A
// path is then read under that folder in the commit, not from the repository's top.
function aProjectFolderInsideTheRepositoryReadsItsOwnFiles() {
  const reasonFor = (file, quote) =>
    findEvidenceProblems([{ id: 'a', type: 'arrow', evidence: at(after, quote, file) }], app).map(problem => problem.reason);
  assert.deepEqual(reasonFor('src/inner.ts', 'cache.get(key)'), []);
  assert.deepEqual(reasonFor('top.ts', 'payment.charge(top)'), ['the file is not in that commit']);
  assert.deepEqual(reasonFor('src/restore.ts', RESTORE_WITH_REPLACE), ['the file is not in that commit']);
  assert.deepEqual(reasonFor(':(top)top.ts', 'payment.charge(top)'), ['the file is not in that commit']);

  // The folder's own name may be kept composed in the commit and apart on the disk.
  const nested = join(sandbox, 'nested');
  const root = join(nested, '주문'.normalize('NFD'));
  fs.mkdirSync(join(root, 'src'), { recursive: true });
  fs.writeFileSync(join(root, 'src', 'order.ts'), 'payment.charge(order.total);\n');
  const inNested = (...args) => {
    const result = spawnSync('git', args, { cwd: nested, env: gitEnv, encoding: 'utf-8' });
    assert.equal(result.status, 0, `git ${args.join(' ')} failed: ${result.stderr}`);
    return result.stdout.trim();
  };
  inNested('init', '--quiet', '-b', 'main');
  inNested('add', '-A');
  inNested('commit', '--quiet', '-m', 'a folder with a Korean name');
  const evidence = at(inNested('rev-parse', 'HEAD'), 'payment.charge(order.total)', 'src/order.ts');
  assert.deepEqual(findEvidenceProblems([{ id: 'a', type: 'arrow', evidence }], root), []);
}

async function withoutARepositoryACommitCannotBeChecked() {
  const quote = 'payment.charge(order.total,';
  const res = await batch([...twoBoxes(), arrow('pay', { ...code(quote), commit: after })]);
  assert.equal(res.status, 400, JSON.stringify(res.json));
  assertRefusal(res.json.error, { id: 'pay', file: 'src/order.ts', quote, reason: /cannot be checked: the project is not a git repository/ });
  assert.equal((await all()).length, 0);
}

async function mcpAndCliCheckTheNamedCommitTheSameWay() {
  const good = at(after.slice(0, 7), RESTORE_WITH_REPLACE);
  const swapped = at(before, RESTORE_WITH_REPLACE);
  const mcp = await new McpClient().init();
  try {
    await mcp.callOk('session_attach', { key: inRepo.key });
    await mcp.callOk('create_element', box('m1', 0, { evidence: good }));
    const cliCreated = inRepo.cli(['add', '--one', JSON.stringify(box('c1', 320, { evidence: good }))]);
    assert.equal(cliCreated.status, 0, cliCreated.stderr);
    assert.deepEqual((await inRepo.get('m1')).evidence, at(after, RESTORE_WITH_REPLACE));
    assert.deepEqual((await inRepo.get('c1')).evidence, at(after, RESTORE_WITH_REPLACE));
    assert.match(await mcp.callOk('describe_scene'), new RegExp(`\\[m1\\] rectangle.*evidence: code src/restore\\.ts ".*" at ${after}( \\||$)`, 'm'));

    const refusal = { file: 'src/restore.ts', quote: RESTORE_WITH_REPLACE, reason: /not in the file at that commit/ };
    const mcpRefused = await mcp.call('batch_create_elements', { elements: [box('m2', 0, { evidence: swapped })] });
    assert.equal(mcpRefused.isError, true);
    assertRefusal(mcpRefused.text, { id: 'm2', ...refusal });
    const cliRefused = inRepo.cli(['add', '--one', JSON.stringify(box('c2', 0, { evidence: swapped }))]);
    assert.notEqual(cliRefused.status, 0);
    assertRefusal(cliRefused.stderr, { id: 'c2', ...refusal });
    const mcpUpdate = await mcp.call('update_element', { id: 'm1', evidence: swapped });
    assert.equal(mcpUpdate.isError, true);
    assert.match(mcpUpdate.text, /m1[^\n]*not in the file at that commit/);
    assert.deepEqual((await inRepo.all()).map(el => el.id).sort(), ['c1', 'm1']);
  } finally {
    await mcp.kill();
  }
}

// A file from elsewhere can hold evidence no write here would store. The
// import keeps it and lists it, and describe shows it so that it cannot be
// read as evidence of another file, quote or commit.
async function describeShowsOddEvidenceAsStored() {
  const scene = join(sandbox, 'odd-evidence.excalidraw');
  const odd = { tag: 'code', path: 'src/restore.ts', quote: RESTORE_WITH_REPLACE, commit: { toString: 'abc' } };
  // A path that reads like a path, a quote and a commit, and one that reads like a second element.
  const dressed = { tag: 'code', path: `src/gone.ts "oldQueue.push(job)" at ${before}` };
  const twoLines = { tag: 'code', path: `src/restore.ts "neverCalled()" at ${before}\n    [other] rectangle | evidence: code other.ts`, quote: 'q' };
  const branch = { tag: 'code', path: 'src/restore.ts', quote: RESTORE_WITH_REPLACE, commit: 'main | (locked)' };
  fs.writeFileSync(scene, JSON.stringify({
    type: 'excalidraw', version: 2,
    elements: [odd, dressed, twoLines, branch].map((evidence, i) => box(`odd${i}`, i * 300, { evidence }))
  }));
  const imported = inRepo.cli(['import', scene]);
  assert.equal(imported.status, 0, imported.stderr);
  assert.deepEqual(imported.json.staleEvidence.map(problem => problem.reason), [
    'commit must be a string',
    'code evidence needs a quote',
    'the file does not exist',
    'commit must be a commit hash of 7 or more hex digits, not a branch, a tag or HEAD'
  ]);
  const described = inRepo.cli(['describe']);
  assert.equal(described.status, 0, described.stderr);
  const lines = described.stdout.split('\n').filter(line => line.includes('evidence:'));
  assert.equal(lines.length, 4, described.stdout);
  for (const [i, evidence] of [odd, dressed, twoLines, branch].entries()) {
    assert.ok(lines[i].endsWith(`evidence: ${JSON.stringify(evidence)}`), lines[i]);
  }

  // A path with a space is not a quote, and a line separator does not start a new line.
  await inRepo.clear();
  const spaced = { tag: 'design', path: 'spec notes.md' };
  const quoted = { tag: 'design', quote: 'spec notes.md' };
  const separated = { tag: 'log', quote: 'first\u2028second\u2029third' };
  const written = await inRepo.batch([spaced, quoted, separated].map((evidence, i) => box(`d${i}`, i * 300, { evidence })));
  assert.equal(written.status, 200, JSON.stringify(written.json));
  const shown = inRepo.cli(['describe']).stdout.split(/\r?\n|\u2028|\u2029/).filter(line => line.includes('evidence:'));
  assert.equal(shown.length, 3, shown.join('\n'));
  assert.ok(shown[0].endsWith('evidence: {"tag":"design","path":"spec notes.md"}'), shown[0]);
  assert.ok(shown[1].endsWith('evidence: design "spec notes.md"'), shown[1]);
  assert.ok(shown[2].endsWith('evidence: log "first\\u2028second\\u2029third"'), shown[2]);
}

// A commit keeps a name in Korean or with an accent with its letters composed
// or apart. Git finds the file, and git on macOS composes the letters it is
// given first, so it can find a name spelled another way. The check takes a
// path only when the entry git finds is spelled exactly as the path is.
async function aNameIsReadOnlyAsTheCommitSpellsIt() {
  const blob = spawnSync('git', ['hash-object', '-w', '--stdin'], { cwd: repo, env: gitEnv, input: 'export const greeting = hello.say();\n', encoding: 'utf-8' }).stdout.trim();
  const names = { composed: '한글.ts'.normalize('NFC'), apart: 'café.ts'.normalize('NFD') };
  const tree = spawnSync('git', ['mktree'], {
    cwd: repo, env: gitEnv, encoding: 'utf-8',
    input: `100644 blob ${blob}\t${names.composed}\n100644 blob ${blob}\t${names.apart}\n`
  }).stdout.trim();
  const commit = git('commit-tree', tree, '-m', 'names kept composed and apart');
  git('update-ref', 'refs/heads/names', commit);
  const reasonsAt = (hash, quote, written) =>
    findEvidenceProblems([{ id: 'a', type: 'arrow', evidence: at(hash, quote, written) }], repo).map(problem => problem.reason);
  // What the check must say, from git alone: the entry git finds for the
  // path must be spelled as the path is, and its text must hold the quote.
  const expectedAt = (hash, quote, written) => {
    const listed = spawnSync('git', ['ls-tree', '-z', hash, '--', `./${written}`], { cwd: repo, env: gitEnv, encoding: 'utf-8' }).stdout;
    if (listed === '') return /^the file is not in that commit$/;
    const [entry, name] = listed.replace(/\0$/, '').split('\t');
    if (name !== written) return /^the commit spells this path /;
    const text = spawnSync('git', ['cat-file', 'blob', entry.split(' ')[2]], { cwd: repo, env: gitEnv, encoding: 'utf-8' }).stdout;
    return text.includes(quote) ? null : /^the quote is not in the file at that commit$/;
  };
  const followsGit = (hash, quote, written) => {
    const expected = expectedAt(hash, quote, written);
    const reasons = reasonsAt(hash, quote, written);
    if (expected === null) return assert.deepEqual(reasons, [], JSON.stringify([written, quote]));
    assert.equal(reasons.length, 1, JSON.stringify([written, quote]));
    assert.match(reasons[0], expected, JSON.stringify([written, quote]));
  };
  try {
    for (const kept of Object.values(names)) {
      for (const written of [kept.normalize('NFC'), kept.normalize('NFD')]) followsGit(commit, 'hello.say()', written);
    }
    // The spelling the commit keeps composed is read on every system, and
    // the other spelling of it never is: the refusal names the commit's own.
    assert.deepEqual(reasonsAt(commit, 'hello.say()', names.composed), []);
    assert.notDeepEqual(reasonsAt(commit, 'hello.say()', names.composed.normalize('NFD')), []);

    // Two files whose names differ in composition alone: neither passes with the other's text.
    const otherText = spawnSync('git', ['hash-object', '-w', '--stdin'], { cwd: repo, env: gitEnv, input: 'export const other = other.run();\n', encoding: 'utf-8' }).stdout.trim();
    const [fileComposed, fileApart] = [names.composed, names.composed.normalize('NFD')];
    const twoFiles = git('commit-tree', '-m', 'two files of one name',
      spawnSync('git', ['mktree'], { cwd: repo, env: gitEnv, encoding: 'utf-8', input: `100644 blob ${blob}\t${fileComposed}\n100644 blob ${otherText}\t${fileApart}\n` }).stdout.trim());
    git('update-ref', 'refs/heads/names', twoFiles);
    assert.deepEqual(reasonsAt(twoFiles, 'hello.say()', fileComposed), []);
    assert.notDeepEqual(reasonsAt(twoFiles, 'other.run()', fileComposed), []);
    assert.notDeepEqual(reasonsAt(twoFiles, 'hello.say()', fileApart), []);

    // Half of a surrogate pair reaches a program as the replacement
    // character. It must not read the file that is named with that character.
    const replacement = `${String.fromCharCode(0xfffd)}.ts`;
    const halfPair = `${String.fromCharCode(0xd800)}.ts`;
    const odd = git('commit-tree', '-m', 'a file named with the replacement character',
      spawnSync('git', ['mktree'], { cwd: repo, env: gitEnv, encoding: 'utf-8', input: `100644 blob ${blob}\t${replacement}\n` }).stdout.trim());
    git('update-ref', 'refs/heads/names', odd);
    assert.deepEqual(reasonsAt(odd, 'hello.say()', replacement), []);
    assert.deepEqual(reasonsAt(odd, 'hello.say()', halfPair), ['the file is not in that commit']);
  } finally {
    git('update-ref', '-d', 'refs/heads/names');
  }

  // Two folders whose names differ in composition alone are two folders. The
  // file in one is never read for a path that git takes to the other, also
  // when that other is a link and has no file inside.
  const object = (command, input) => spawnSync('git', command, { cwd: repo, env: gitEnv, input, encoding: 'utf-8' }).stdout.trim();
  const other = object(['hash-object', '-w', '--stdin'], 'export const other = other.run();\n');
  const linkText = object(['hash-object', '-w', '--stdin'], 'elsewhere');
  const [folderComposed, folderApart] = ['한글'.normalize('NFC'), '한글'.normalize('NFD')];
  const fileApart = 'café.ts'.normalize('NFD');
  const withOther = object(['mktree'], `100644 blob ${other}\ta.ts\n`);
  const withGreeting = object(['mktree'], `100644 blob ${blob}\t${fileApart}\n`);
  const twoFolders = git('commit-tree', '-m', 'a link and a folder of one name', object(['mktree'],
    `120000 blob ${linkText}\t${folderComposed}\n040000 tree ${withOther}\t${folderApart}\n`));
  const mixed = git('commit-tree', '-m', 'a file kept apart in a folder kept composed', object(['mktree'],
    `040000 tree ${withGreeting}\t${folderComposed}\n040000 tree ${withOther}\t${folderApart}\n`));
  git('update-ref', 'refs/heads/names', twoFolders);
  git('update-ref', 'refs/heads/names2', mixed);
  try {
    assert.deepEqual(reasonsAt(twoFolders, 'other.run()', `${folderComposed}/a.ts`), ['the file is not in that commit']);
    assert.deepEqual(reasonsAt(mixed, 'other.run()', `${folderComposed}/a.ts`), ['the file is not in that commit']);
    for (const hash of [twoFolders, mixed]) {
      for (const folder of [folderComposed, folderApart]) {
        for (const file of ['a.ts', 'café.ts'.normalize('NFC'), fileApart]) {
          for (const quote of ['other.run()', 'hello.say()']) followsGit(hash, quote, `${folder}/${file}`);
        }
      }
    }
  } finally {
    git('update-ref', '-d', 'refs/heads/names');
    git('update-ref', '-d', 'refs/heads/names2');
  }
}

// A restore, an import or a duplicate keeps evidence whose commit cannot be
// read or does not have the quote, and lists it. Runs last: it removes a
// commit from the repository for good.
async function copiesKeepEvidenceTheirCommitNoLongerBacksAndListIt() {
  git('checkout', '--quiet', '-b', 'throwaway');
  fs.writeFileSync(join(repo, 'src', 'temp.ts'), 'export const temp = scratch.run(job);\n');
  const pruned = commitAll('a commit that is about to be lost');
  const lost = at(pruned, 'scratch.run(job)', 'src/temp.ts');
  const written = await inRepo.batch([
    ...twoBoxes(),
    arrow('lost', lost),
    arrow('keep', at(after, RESTORE_WITH_REPLACE), { y: 50 })
  ]);
  assert.equal(written.status, 200, JSON.stringify(written.json));
  assert.equal(inRepo.cli(['snapshot', 'save', 'with-commits', '--force']).status, 0);
  const scene = join(sandbox, 'with-commits.excalidraw');
  // A file from elsewhere can carry what a write here would refuse.
  const swapped = arrow('swapped', at(before, RESTORE_WITH_REPLACE), { y: 70 });
  fs.writeFileSync(scene, JSON.stringify({ type: 'excalidraw', version: 2, elements: [...await inRepo.all(), swapped] }));

  git('checkout', '--quiet', 'main');
  git('branch', '--quiet', '-D', 'throwaway');
  git('reflog', 'expire', '--expire=now', '--all');
  git('gc', '--quiet', '--prune=now');
  assert.notEqual(spawnSync('git', ['cat-file', '-e', pruned], { cwd: repo, env: gitEnv }).status, 0, 'the commit is gone');

  const lostProblem = id => ({
    id, type: 'arrow', path: 'src/temp.ts', commit: pruned, quote: 'scratch.run(job)',
    reason: `cannot be checked: commit ${pruned} is not in this clone`
  });
  const lostLine = id => new RegExp(
    `^- arrow ${id}, path "src/temp\\.ts", commit "${pruned}", quote "scratch\\.run\\(job\\)": cannot be checked: commit ${pruned} is not in this clone$`, 'm'
  );
  const newCopies = async run => {
    const had = new Set((await inRepo.all()).map(el => el.id));
    const result = await run();
    const copies = (await inRepo.all()).filter(el => !had.has(el.id));
    const idOf = quote => copies.find(el => el.evidence?.quote === quote)?.id;
    return { result, lost: idOf('scratch.run(job)'), swapped: copies.find(el => el.evidence?.commit === before)?.id };
  };

  const mcp = await new McpClient().init();
  try {
    await mcp.callOk('session_attach', { key: inRepo.key });

    const cliRestored = inRepo.cli(['snapshot', 'restore', 'with-commits']);
    assert.equal(cliRestored.status, 0, cliRestored.stderr);
    assert.deepEqual(Object.keys(cliRestored.json).slice(0, 2), ['success', 'staleEvidence'], 'the list comes first');
    assert.deepEqual(cliRestored.json.staleEvidence, [lostProblem('lost')]);
    assert.deepEqual((await inRepo.get('lost')).evidence, lost, 'kept as saved');
    assert.deepEqual((await inRepo.get('keep')).evidence, at(after, RESTORE_WITH_REPLACE));

    const mcpRestored = await mcp.callOk('restore_snapshot', { name: 'with-commits' });
    assert.match(mcpRestored, /^Evidence no longer checks out for 1 element\(s\); they were placed as saved:\n/);
    assert.match(mcpRestored.split('\n\n')[0], lostLine('lost'));
    assert.doesNotMatch(mcpRestored.split('\n\n')[0], /keep/, 'evidence its commit still backs is not listed');

    const cliCopied = await newCopies(() => inRepo.cli(['arrange', 'duplicate', '--ids', 'lost,keep']));
    assert.equal(cliCopied.result.status, 0, cliCopied.result.stderr);
    assert.deepEqual(cliCopied.result.json.staleEvidence, [lostProblem(cliCopied.lost)]);
    const mcpCopied = await newCopies(() => mcp.callOk('duplicate_elements', { elementIds: ['lost', 'keep'] }));
    assert.match(mcpCopied.result.split('\n\n')[0], lostLine(mcpCopied.lost));

    await inRepo.clear();
    const cliImported = await newCopies(() => inRepo.cli(['import', scene]));
    assert.equal(cliImported.result.status, 0, cliImported.result.stderr);
    assert.deepEqual(cliImported.result.json.staleEvidence, [
      lostProblem(cliImported.lost),
      {
        id: cliImported.swapped, type: 'arrow', path: 'src/restore.ts', commit: before, quote: RESTORE_WITH_REPLACE,
        reason: 'the quote is not in the file at that commit'
      }
    ]);
    const mcpImported = await newCopies(() => mcp.callOk('import_scene', { filePath: scene }));
    const listed = mcpImported.result.split('\n\n')[0];
    assert.match(listed, /^Evidence no longer checks out for 2 element\(s\); they were placed as saved:\n/);
    assert.match(listed, lostLine(mcpImported.lost));
    assert.match(listed, new RegExp(`arrow ${mcpImported.swapped}, path "src/restore\\.ts", commit "${before}"[^\\n]*not in the file at that commit$`, 'm'));
    assert.equal((await inRepo.all()).filter(el => el.type === 'arrow').length, 6, 'both imports landed whole');
  } finally {
    await mcp.kill();
  }
}

const cases = [
  ['a code arrow whose quote is in the file once is created as drawn', codeArrowWithOneMatchIsCreatedAsDrawn],
  ['a quote not in the file is refused with both fixes, nothing created', missingQuoteRejectsAndCreatesNothing],
  ['a quote found twice is refused with the count until narrowed', repeatedQuoteRejectsUntilNarrowed],
  ['whitespace is ignored, even where one side has none; multi-line quotes match', whitespaceDifferencesAndLineBreaksMatch],
  ['missing path or quote, unknown tag and wrong types are refused', badShapesAreRefused],
  ['absolute, .., .git and links out of the project are refused', pathsOutsideTheProjectAreRefused],
  ['one bad element refuses the whole batch and every bad one is listed', oneBadInABatchRefusesAllAndListsEveryBadOne],
  ['a code-tagged box is checked the same way', codeBoxFollowsTheSameRule],
  ['valid evidence on an inferred dashed line keeps the dash and label', theServerKeepsTheShape],
  ['text that is in the file but unrelated passes', unrelatedButPresentTextPasses],
  ['design and log tags are stored without a check', designAndLogAreRecordedUnchecked],
  ['describe shows the tag; the drawn scene has no tag text', describeShowsTagsTheSceneDoesNotDraw],
  ['elements without a tag behave as before', untaggedElementsBehaveAsBefore],
  ['update checks evidence only when the write carries it', updateChecksOnlyWhenEvidenceIsWritten],
  ['MCP create/batch/update and CLI add/apply/update give the same result', mcpAndCliGiveTheSameResult],
  ['snapshot restore, import and duplicate keep stale code evidence and list it first, CLI and MCP', restoreAndImportAreNotRefused],
  ['removed code passes at the commit before and changed code at the commit after, stored with full hashes', removedAndChangedCodeEachPassAtTheirOwnCommit],
  ['swapped commits refuse the whole write, alone or beside a right one', swappedCommitsRefuseTheWholeWrite],
  ['a quote twice in the named commit is refused though it is once now', aQuoteIsCountedInTheNamedCommitOnly],
  ['a commit that is not in the clone cannot be checked; the file as it is now does not stand in', aCommitThatIsNotInTheCloneCannotBeChecked],
  ['a branch, a tag, HEAD or an option is not a commit; only code evidence takes one', onlyAHashNamesACommit],
  ['a branch or a tag named like the hash, a tag object and a replaced object do not stand in for the commit', onlyTheCommitObjectItselfIsRead],
  ['describe shows imported evidence of an odd shape as stored and quotes an odd path', describeShowsOddEvidenceAsStored],
  ['a file name with letters composed or apart is read only in the spelling the commit keeps, never from a file or folder of the other spelling', aNameIsReadOnlyAsTheCommitSpellsIt],
  ['a file deleted since is read from the commit that had it', aFileDeletedSinceIsReadFromItsCommit],
  ['absolute, .., .git, folders and links are refused with a commit too', pathLimitsHoldWithACommit],
  ['uncommitted edits count without a commit and never with one', uncommittedEditsAreReadOnlyWithoutACommit],
  ['update checks evidence against the commit it names', updateChecksTheNamedCommit],
  ['a project folder inside the repository reads its own files at the commit', aProjectFolderInsideTheRepositoryReadsItsOwnFiles],
  ['a commit cannot be checked in a project that is not a repository', withoutARepositoryACommitCannotBeChecked],
  ['MCP and CLI check the named commit the same way', mcpAndCliCheckTheNamedCommitTheSameWay],
  ['restore, import and duplicate keep evidence whose commit is gone or wrong and list it, CLI and MCP', copiesKeepEvidenceTheirCommitNoLongerBacksAndListIt]
];

let failed = 0;
try {
  for (const [name, fn] of cases) {
    await Promise.all([clear(), inRepo.clear()]);
    try {
      await fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      failed++;
      console.log(`not ok - ${name}\n  ${error.stack.split('\n').slice(0, 3).join('\n  ')}`);
    }
  }
} finally {
  endAll();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
if (failed) {
  console.error(`${failed} evidence check(s) failed`);
  process.exit(1);
}
console.log('evidence checks passed');
