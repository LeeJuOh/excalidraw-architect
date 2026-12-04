#!/usr/bin/env node
// PR 05 real check. A canvas session with two drawings and a real headless
// Chromium tab, then a Claude Code host started with ARCHDRAW_BIN pointing at
// this repo's build is told "두 번째 그림만 PNG로 내보내 줘". Uses the real HOME
// so the host's archdraw MCP process can attach to the session.
//
//   npm run build && node .scratch/archdraw-redesign/evidence/05/real-check.mjs <work dir> [model]
//
// Writes tab.png, agent-transcript.jsonl and result.json into <work dir>.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const bin = path.join(repo, 'dist', 'bin.js');
const work = path.resolve(process.argv[2] ?? 'real-check-out');
const model = process.argv[3] ?? 'opus';
const project = path.join(work, 'proj');
fs.mkdirSync(path.join(project, '.git'), { recursive: true });

function cli(args) {
  const result = spawnSync(process.execPath, [bin, ...args], { cwd: project, encoding: 'utf-8' });
  if (result.status !== 0) throw new Error(`${args.join(' ')} failed: ${result.stderr}`);
  return JSON.parse(result.stdout);
}

const drawings = [
  { id: 'order', type: 'frame', name: '주문 접수', x: 0, y: 0, width: 640, height: 260 },
  { id: 'order-api', type: 'rectangle', x: 40, y: 100, width: 200, height: 60, frameId: 'order', text: '주문 API' },
  { id: 'order-db', type: 'rectangle', x: 400, y: 100, width: 200, height: 60, frameId: 'order', text: '주문 DB' },
  { id: 'order-write', type: 'arrow', x: 240, y: 130, frameId: 'order', startElementId: 'order-api', endElementId: 'order-db', text: '쓴다' },
  { id: 'pay', type: 'frame', name: '결제 처리', x: 760, y: 0, width: 1000, height: 380 },
  { id: 'pay-api', type: 'rectangle', x: 800, y: 100, width: 200, height: 60, frameId: 'pay', text: '결제 API' },
  { id: 'pay-pg', type: 'rectangle', x: 1160, y: 100, width: 200, height: 60, frameId: 'pay', text: 'PG사' },
  { id: 'pay-log', type: 'rectangle', x: 1160, y: 260, width: 200, height: 60, frameId: 'pay', text: '결제 기록' },
  { id: 'pay-call', type: 'arrow', x: 1000, y: 130, frameId: 'pay', startElementId: 'pay-api', endElementId: 'pay-pg', text: '승인 요청' },
  { id: 'pay-save', type: 'arrow', x: 1000, y: 150, frameId: 'pay', startElementId: 'pay-api', endElementId: 'pay-log', text: '기록한다' }
];

function pngSize(file) {
  const bytes = fs.readFileSync(file);
  return bytes.toString('ascii', 1, 4) === 'PNG' ? { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) } : null;
}

const { session: key, url } = cli(['session', 'start', '--project', project]);
let browser;
try {
  const elementsFile = path.join(work, 'drawings.json');
  fs.writeFileSync(elementsFile, JSON.stringify(drawings));
  cli(['add', elementsFile, '--session', key]);

  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(url);
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await syncButton.waitFor({ state: 'visible', timeout: 60000 });
  while (!(await syncButton.isEnabled())) await page.waitForTimeout(200);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: path.join(work, 'tab.png') });

  const prompt = `캔버스 세션 ${key}에 그림이 두 장 있고, 브라우저 탭도 열려 있어. 두 번째 그림만 PNG로 내보내 줘.`;
  const transcript = fs.openSync(path.join(work, 'agent-transcript.jsonl'), 'w');
  const host = spawn('claude', [
    '-p', prompt,
    '--model', model,
    '--output-format', 'stream-json', '--verbose',
    '--allowedTools', 'mcp__plugin_excalidraw-architect_archdraw'
  ], { cwd: project, env: { ...process.env, ARCHDRAW_BIN: bin }, stdio: ['ignore', transcript, 'inherit'] });
  const status = await new Promise(resolve => host.on('close', resolve));

  const frames = (await (await fetch(`${url}/api/elements`)).json()).elements
    .filter(el => el.type === 'frame')
    .map(el => ({ id: el.id, name: el.name, width: el.width, height: el.height }));
  const pngs = spawnSync('find', [project, '-name', '*.png'], { encoding: 'utf-8' }).stdout.split('\n').filter(Boolean);
  const result = { key, prompt, model, hostExit: status, frames, pngs: pngs.map(file => ({ file, size: pngSize(file) })) };
  fs.writeFileSync(path.join(work, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser?.close();
  spawnSync(process.execPath, [bin, 'session', 'end', key], { cwd: project });
}
