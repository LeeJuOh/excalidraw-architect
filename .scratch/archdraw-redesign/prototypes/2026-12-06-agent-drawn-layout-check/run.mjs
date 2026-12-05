#!/usr/bin/env node
// Throwaway harness: one agent-drawn diagram per run.
//
//   node run.mjs <prompt name>
//
// 1. Starts a fresh canvas session with the repo build (own session per run).
// 2. Opens a headless Chromium tab on it and keeps it open.
// 3. Runs `claude -p` from a neutral folder outside the repo with
//    ARCHDRAW_BIN=<repo>/dist/bin.js. The host may only use the archdraw tools
//    and MCP resources, and may not start or end sessions; the prompt tells it
//    to attach to this session. No layout coaching is added.
// 4. Logs every archdraw tool result with its index and tool name, dumps the
//    scene at host exit and 4 s later, runs findLayoutProblems on both, and
//    exports a PNG from the tab.
// 5. Ends the session it started and closes the tab.

import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = '/Users/leejuo/Desktop/project/excalidraw-architect';
const hostCwd = '/private/tmp/claude-501/-Users-leejuo-Desktop-project-excalidraw-architect/bcc7d9c9-b387-4880-885d-16e48576b5cc/scratchpad/host-cwd';
const name = process.argv[2];
const prompts = JSON.parse(fs.readFileSync(path.join(here, 'prompts.json'), 'utf8'));
if (!prompts[name]) throw new Error(`no prompt ${name}`);
const out = path.join(here, 'runs', name);
fs.mkdirSync(out, { recursive: true });
const bin = path.join(repo, 'dist/bin.js');
const { chromium } = await import(pathToFileURL(path.join(repo, 'node_modules/playwright/index.mjs')).href);
const { findLayoutProblems } = await import(pathToFileURL(path.join(repo, 'dist/core/layout-check.js')).href);
const TOOL = 'mcp__plugin_excalidraw-architect_archdraw__';
const TIMEOUT_MS = Number(process.env.RUN_TIMEOUT_MS ?? 15 * 60 * 1000);

const started = JSON.parse(execFileSync(process.execPath, [bin, 'session', 'start', '--project', hostCwd], { encoding: 'utf8' }));
fs.appendFileSync(path.join(here, 'sessions-started.txt'), `${new Date().toISOString()} ${name} ${started.session} ${started.url}\n`);
console.log('session', started.session, started.url);

const prompt = `archdraw 캔버스 세션 ${started.session}에 session_attach로 붙어서 그려. 새 세션은 만들지 마.\n\n${prompts[name]}`;
fs.writeFileSync(path.join(out, 'prompt.txt'), prompt + '\n');

async function scene() {
  const r = await fetch(`${started.url}/api/elements`);
  return (await r.json()).elements;
}

let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(started.url);
  await page.waitForSelector('.excalidraw', { timeout: 30000 });

  const transcript = fs.createWriteStream(path.join(out, 'transcript.jsonl'));
  const t0 = Date.now();
  const host = spawn('claude', [
    '-p', prompt,
    '--model', process.env.HOST_MODEL ?? 'opus',
    '--output-format', 'stream-json', '--verbose',
    '--allowedTools', `${TOOL}*`, 'ListMcpResourcesTool', 'ReadMcpResourceTool',
    '--disallowedTools', `${TOOL}session_start`, `${TOOL}session_end`, 'Bash', 'Write', 'Edit'
  ], { cwd: hostCwd, env: { ...process.env, ARCHDRAW_BIN: bin }, stdio: ['ignore', 'pipe', 'inherit'] });
  host.stdout.pipe(transcript);
  const killer = setTimeout(() => { console.log('timeout, killing own host'); host.kill('SIGTERM'); }, TIMEOUT_MS);
  const code = await new Promise(resolve => host.on('close', resolve));
  clearTimeout(killer);
  transcript.end();
  console.log('host exit', code, 'seconds', Math.round((Date.now() - t0) / 1000));

  const atExit = await scene();
  await page.waitForTimeout(4000);
  const later = await scene();
  fs.writeFileSync(path.join(out, 'scene-at-exit.json'), JSON.stringify(atExit, null, 1));
  fs.writeFileSync(path.join(out, 'scene-later.json'), JSON.stringify(later, null, 1));
  const final = { atExit: findLayoutProblems(atExit), later: findLayoutProblems(later) };
  fs.writeFileSync(path.join(out, 'final-problems.json'), JSON.stringify(final, null, 1));

  await page.evaluate(() => document.fonts.ready);
  const exp = await fetch(`${started.url}/api/export/image`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ format: 'png' })
  });
  const body = await exp.json();
  if (body.success) fs.writeFileSync(path.join(out, 'final.png'), Buffer.from(body.data, 'base64'));
  else console.log('export failed', body.error);
  await page.screenshot({ path: path.join(out, 'tab-final.png') });

  // Every tool call and result, in order.
  const log = [];
  const calls = new Map();
  let idx = 0, shot = 0;
  let model = '';
  for (const line of fs.readFileSync(path.join(out, 'transcript.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    if (event.type === 'system' && event.model) model = event.model;
    for (const part of event.message?.content ?? []) {
      if (part.type === 'text' && event.type === 'assistant') log.push(`=== assistant text\n${part.text}`);
      if (part.type === 'tool_use') {
        const n = ++idx;
        calls.set(part.id, { n, name: part.name.replace(TOOL, '') });
        log.push(`=== call #${n} ${part.name.replace(TOOL, '')}\n${JSON.stringify(part.input)}`);
      }
      if (part.type !== 'tool_result') continue;
      const c = calls.get(part.tool_use_id) ?? { n: '?', name: '?' };
      for (const item of Array.isArray(part.content) ? part.content : [{ type: 'text', text: String(part.content) }]) {
        if (item.type === 'text') log.push(`=== result #${c.n} ${c.name}\n${item.text}`);
        if (item.type === 'image') {
          const file = `host-screenshot-${++shot}.png`;
          fs.writeFileSync(path.join(out, file), Buffer.from(item.source.data, 'base64'));
          log.push(`=== result #${c.n} ${c.name}\n[image ${file}]`);
        }
      }
    }
  }
  fs.writeFileSync(path.join(out, 'log.txt'), `model: ${model}\nhost exit: ${code}\n\n` + log.join('\n\n') + '\n');
  console.log('model', model, 'calls', idx, 'screenshots', shot, 'final problems', final.atExit.length, final.later.length);
} finally {
  await browser?.close();
  try { execFileSync(process.execPath, [bin, 'session', 'end', started.session], { stdio: 'inherit' }); }
  catch (e) { console.log('session end failed', e.message); }
  fs.appendFileSync(path.join(here, 'sessions-started.txt'), `${new Date().toISOString()} ${name} ended ${started.session}\n`);
}
