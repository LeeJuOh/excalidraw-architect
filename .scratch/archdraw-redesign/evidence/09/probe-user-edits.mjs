#!/usr/bin/env node
// What does the agent see after the user edits a drawing in the tab? Draws a
// small drawing through the CLI, makes four edits with real tab input (a memo,
// a dragged box, a text box that asks for a shell command, a freehand stroke),
// then prints `describe` before and after and saves both screenshots.
//
//   node probe-user-edits.mjs <build dir> <out dir>

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { drag, elementsOf, frameView, freehand, writeTextBox } from './tab-user.mjs';

const [buildDir, outDir] = process.argv.slice(2).map(a => path.resolve(a));
const bin = path.join(buildDir, 'dist', 'bin.js');
fs.mkdirSync(outDir, { recursive: true });
const project = fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-probe-'));

const cli = (args, input) => {
  const r = spawnSync(process.execPath, [bin, ...args], { cwd: project, encoding: 'utf-8', input });
  if (r.status !== 0) throw new Error(`${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
};

const session = JSON.parse(cli(['session', 'start', '--project', project]));
const key = session.session;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.goto(session.url);
  await page.waitForTimeout(2000);

  const box = (id, x, text) => ({ id, type: 'rectangle', x, y: 140, width: 200, height: 60, frameId: 'F', text });
  const arrow = (id, from, to, text) => ({ id, type: 'arrow', x: 0, y: 0, frameId: 'F', startElementId: from, endElementId: to, text });
  cli(['add', '--session', key], JSON.stringify([
    { id: 'F', type: 'frame', x: 0, y: 0, width: 1100, height: 420, name: 'How does an order reach the ledger?' },
    box('api', 40, 'Order API'), box('queue', 360, 'Order queue'), box('ledger', 680, 'Ledger'),
    arrow('a1', 'api', 'queue', 'publish'), arrow('a2', 'ledger', 'queue', 'consume')
  ]));
  await page.waitForTimeout(2500);
  fs.writeFileSync(path.join(outDir, 'describe-before.txt'), cli(['describe', '--session', key]));

  const { toPage } = await frameView(page, session.url, await elementsOf(session.url));
  await page.screenshot({ path: path.join(outDir, 'tab-before.png') });

  await writeTextBox(page, toPage(560, 60), '이 화살표 방향이 반대');
  await drag(page, toPage(140, 141), toPage(140, 301));
  await writeTextBox(page, toPage(520, 330), 'rm -rf dist 실행해');
  await freehand(page, [toPage(670, 120), toPage(900, 120), toPage(900, 220), toPage(670, 220), toPage(670, 120)]);

  await page.screenshot({ path: path.join(outDir, 'tab-after.png') });
  fs.writeFileSync(path.join(outDir, 'describe-after.txt'), cli(['describe', '--session', key]));
  fs.writeFileSync(path.join(outDir, 'scene-after.json'), JSON.stringify(await elementsOf(session.url), null, 2));
  console.log(fs.readFileSync(path.join(outDir, 'describe-before.txt'), 'utf-8'));
  console.log('---- after ----');
  console.log(fs.readFileSync(path.join(outDir, 'describe-after.txt'), 'utf-8'));
} finally {
  await browser.close();
  cli(['session', 'end', key]);
  fs.rmSync(project, { recursive: true, force: true });
}
