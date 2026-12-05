#!/usr/bin/env node
// Throwaway: replay a run's recorded write calls through the archdraw MCP
// stdio server into a fresh canvas session with a tab open, and export a PNG
// after every write whose response carries layout problems. This shows the
// intermediate states the host saw alerts for.
//
//   node replay.mjs <run name>
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = '/Users/leejuo/Desktop/project/excalidraw-architect';
const hostCwd = '/private/tmp/claude-501/-Users-leejuo-Desktop-project-excalidraw-architect/bcc7d9c9-b387-4880-885d-16e48576b5cc/scratchpad/host-cwd';
const bin = path.join(repo, 'dist/bin.js');
const name = process.argv[2];
const runDir = path.join(here, 'runs', name);
const out = path.join(runDir, 'replay');
fs.mkdirSync(out, { recursive: true });
const TOOL = 'mcp__plugin_excalidraw-architect_archdraw__';
const READ_ONLY = new Set(['session_attach', 'describe_scene', 'get_canvas_screenshot', 'get_element', 'query_elements', 'get_resource', 'snapshot_scene', 'restore_snapshot', 'export_scene', 'export_to_image']);
const { chromium } = await import(pathToFileURL(path.join(repo, 'node_modules/playwright/index.mjs')).href);

// Recorded calls, with whether the original result was an error.
const calls = [];
const byId = new Map();
for (const line of fs.readFileSync(path.join(runDir, 'transcript.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const ev = JSON.parse(line);
  for (const part of ev.message?.content ?? []) {
    if (part.type === 'tool_use' && part.name.startsWith(TOOL)) {
      const c = { n: 0, name: part.name.replace(TOOL, ''), input: part.input };
      byId.set(part.id, c); calls.push(c);
    }
    if (part.type === 'tool_result' && byId.has(part.tool_use_id)) byId.get(part.tool_use_id).error = !!part.is_error;
  }
}

const started = JSON.parse(execFileSync(process.execPath, [bin, 'session', 'start', '--project', hostCwd], { encoding: 'utf8' }));
fs.appendFileSync(path.join(here, 'sessions-started.txt'), `${new Date().toISOString()} replay ${name} ${started.session} ${started.url}\n`);
let browser, mcp;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(started.url);
  await page.waitForSelector('.excalidraw', { timeout: 30000 });

  mcp = spawn(process.execPath, [bin], { cwd: hostCwd, stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '';
  const waiting = new Map();
  mcp.stdout.on('data', d => {
    buf += d; const lines = buf.split('\n'); buf = lines.pop();
    for (const l of lines) { if (!l.trim()) continue; const m = JSON.parse(l); waiting.get(m.id)?.(m); waiting.delete(m.id); }
  });
  let id = 0;
  const rpc = (method, params) => new Promise(resolve => { const i = ++id; waiting.set(i, resolve); mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: i, method, params }) + '\n'); });
  await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'replay', version: '0' } });
  mcp.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  const call = async (tool, args) => (await rpc('tools/call', { name: tool, arguments: args })).result;
  await call('session_attach', { key: started.session });

  const log = [];
  let k = 0;
  for (const c of calls) {
    k++;
    if (READ_ONLY.has(c.name) || c.name.startsWith('session_') || c.error) continue;
    const res = await call(c.name, c.input);
    const text = (res?.content ?? []).filter(x => x.type === 'text').map(x => x.text).join('\n');
    const m = text.match(/Layout problems \(\d+\)[^\n]*\n((?:- [^\n]*\n?)+)/);
    log.push(`#${k} ${c.name}${res?.isError ? ' ERROR' : ''}\n${m ? m[1].trim() : '(no alerts)'}`);
    if (m) {
      await page.waitForTimeout(1500);
      const r = await fetch(`${started.url}/api/export/image`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ format: 'png' }) });
      const body = await r.json();
      if (body.success) fs.writeFileSync(path.join(out, `after-${k}.png`), Buffer.from(body.data, 'base64'));
      else log.push(`  export failed: ${body.error}`);
      fs.writeFileSync(path.join(out, `scene-after-${k}.json`), JSON.stringify((await (await fetch(`${started.url}/api/elements`)).json()).elements));
    }
  }
  fs.writeFileSync(path.join(out, 'replay-log.txt'), log.join('\n\n') + '\n');
  console.log(log.join('\n\n'));
} finally {
  mcp?.kill();
  await browser?.close();
  try { execFileSync(process.execPath, [bin, 'session', 'end', started.session], { stdio: 'ignore' }); } catch (e) { console.log('end failed', e.message); }
  fs.appendFileSync(path.join(here, 'sessions-started.txt'), `${new Date().toISOString()} replay ${name} ended ${started.session}\n`);
}
