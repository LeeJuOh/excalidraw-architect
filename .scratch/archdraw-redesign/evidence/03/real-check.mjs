#!/usr/bin/env node
// PR 03 real check: a fresh host draws through this checkout's build while a
// real browser tab is open on the canvas.
//
//   node real-check.mjs <repo checkout with a built dist/> <out dir>
//
// 1. Starts a canvas session with the checkout's CLI.
// 2. Opens a Chromium tab on it and keeps it open.
// 3. Runs `claude -p` with ARCHDRAW_BIN=<checkout>/dist/bin.js, so the
//    archdraw plugin's MCP server is this build, and asks it to draw a 200x60
//    box with a long Korean label and a box right below it. The prompt does
//    not mention overlaps; the draw response has to.
// 4. Saves the host transcript, every archdraw tool result as text, every
//    screenshot the host received, and one screenshot of the tab at the end.
// 5. Ends the canvas session.

import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = path.resolve(process.argv[2] ?? '.');
const out = path.resolve(process.argv[3] ?? 'real');
fs.mkdirSync(out, { recursive: true });
const bin = path.join(repo, 'dist/bin.js');
const { chromium } = await import(pathToFileURL(path.join(repo, 'node_modules/playwright/index.mjs')).href);

const started = JSON.parse(execFileSync(process.execPath, [bin, 'session', 'start', '--project', repo], { encoding: 'utf8' }));
console.log('session', started.session, started.url);

const LABEL = '주문이 확정되면 재고를 차감하고 결제 결과를 기다린 뒤 실패하면 보상 트랜잭션으로 재고를 되돌리는 오케스트레이터';
const prompt = [
  `archdraw 캔버스 세션 ${started.session}에 session_attach로 붙어. 새 세션은 만들지 마.`,
  `그 캔버스에 그림 하나를 그려 줘. 200x60 박스 하나에 라벨 "${LABEL}"을 넣고,`,
  '그 박스 바로 아래 20px 간격에 200x60 박스 "재고 서비스"를 붙여 그려.',
  ...(process.env.LAYOUT_FREE ? ['이 크기와 위치는 처음 배치일 뿐이니, 필요하면 네가 바꿔도 돼.'] : []),
  '다 그리면 get_canvas_screenshot으로 캔버스를 보고, 그 화면을 나한테 보여 주면서 끝내.'
].join(' ');
fs.writeFileSync(path.join(out, 'prompt.txt'), prompt + '\n');

let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto(started.url);
  await page.waitForSelector('.excalidraw', { timeout: 20000 });

  const transcript = fs.createWriteStream(path.join(out, 'transcript.jsonl'));
  const host = spawn('claude', [
    '-p', prompt,
    '--model', process.env.HOST_MODEL ?? 'opus',
    '--output-format', 'stream-json', '--verbose',
    '--allowedTools', 'mcp__plugin_excalidraw-architect_archdraw__*'
  ], { cwd: repo, env: { ...process.env, ARCHDRAW_BIN: bin }, stdio: ['ignore', 'pipe', 'inherit'] });
  host.stdout.pipe(transcript);
  const code = await new Promise(resolve => host.on('close', resolve));
  transcript.end();
  console.log('host exit', code);

  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(out, 'tab-final.png') });

  const results = [];
  let shot = 0;
  const names = new Map();
  for (const line of fs.readFileSync(path.join(out, 'transcript.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    for (const part of event.message?.content ?? []) {
      if (part.type === 'tool_use') names.set(part.id, part.name.replace(/^mcp__plugin_excalidraw-architect_archdraw__/, ''));
      if (part.type === 'text' && event.type === 'assistant') results.push(`--- assistant\n${part.text}`);
      if (part.type !== 'tool_result') continue;
      const name = names.get(part.tool_use_id) ?? part.tool_use_id;
      for (const item of Array.isArray(part.content) ? part.content : [{ type: 'text', text: String(part.content) }]) {
        if (item.type === 'text') results.push(`--- ${name}\n${item.text}`);
        if (item.type === 'image') {
          const file = `host-screenshot-${++shot}.png`;
          fs.writeFileSync(path.join(out, file), Buffer.from(item.source.data, 'base64'));
          results.push(`--- ${name}\n[image ${file}]`);
        }
      }
    }
  }
  fs.writeFileSync(path.join(out, 'responses.txt'), results.join('\n\n') + '\n');
  console.log('tool results', results.length, 'host screenshots', shot);
} finally {
  await browser?.close();
  execFileSync(process.execPath, [bin, 'session', 'end', started.session], { stdio: 'inherit' });
}
