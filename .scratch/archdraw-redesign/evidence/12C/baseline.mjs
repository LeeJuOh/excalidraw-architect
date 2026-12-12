#!/usr/bin/env node
// Task 12C before-and-after record. Boots <repo>/dist/server.js with a sandbox
// HOME, draws one drawing the way the MCP process prepares it (prepareElement
// from the same build): boxes with fills only, a store part with a fill, the
// three change badges at top left, a RISK badge at top right and a NEW arrow
// in the change colour. The frame names what its fills mean (`colors`), a
// field main does not know. Prints what the legend lists, the colours its
// samples have, the colour each label is stored and exported with, and what
// the frame keeps of the meanings.
//
//   node baseline.mjs <repo checkout with a built dist/>

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const repo = path.resolve(process.argv[2] ?? '.');
const { prepareElement } = await import(pathToFileURL(path.join(repo, 'dist/core/normalize.js')).href);
const { expandElementsForExport } = await import(pathToFileURL(path.join(repo, 'dist/core/expand-elements.js')).href);

const sandbox = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'archdraw-12c-')));
const port = 38000 + Math.floor(Math.random() * 1000);
const base = `http://127.0.0.1:${port}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const child = spawn(process.execPath, [path.join(repo, 'dist/server.js')], {
  cwd: repo,
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', LOG_LEVEL: 'error', HOME: sandbox, ARCHDRAW_PROJECT_ROOT: sandbox },
  stdio: ['ignore', 'ignore', 'pipe']
});

async function api(method, route, body) {
  const response = await fetch(`${base}${route}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  return { status: response.status, json: await response.json() };
}

const S = { strokeWidth: 1, fillStyle: 'solid', roughness: 1, strokeColor: '#1e1e1e', frameId: 'f' };
const scene = [
  { id: 'f', type: 'frame', name: '주문과 결제', x: 0, y: 0, colors: { '#dbe4ff': '주문', '#c3fae8': '결제' } },
  { id: 'order', type: 'rectangle', x: 40, y: 160, width: 200, height: 60, backgroundColor: '#dbe4ff', text: '주문 API\nservice · order-api', ...S },
  { id: 'order-db', type: 'rectangle', part: 'cylinder', x: 40, y: 410, backgroundColor: '#dbe4ff', text: '주문 DB\nDB · PostgreSQL', ...S },
  { id: 'pay', type: 'rectangle', x: 480, y: 160, width: 200, height: 60, backgroundColor: '#c3fae8', text: '결제 API\nservice · payment-api', ...S },
  { id: 'pay-changed', type: 'rectangle', x: 480, y: 130, width: 92, height: 30, text: 'CHANGED', fontSize: 14, ...S, strokeColor: '#1971c2', backgroundColor: '#d0ebff' },
  { id: 'pay-risk', type: 'rectangle', x: 608, y: 130, width: 72, height: 30, text: 'RISK', fontSize: 14, ...S, strokeColor: '#e67700', backgroundColor: '#fff3bf' },
  { id: 'pg', type: 'rectangle', x: 920, y: 160, width: 200, height: 60, backgroundColor: '#ffffff', text: 'PG사\nexternal', ...S },
  { id: 'pg-new', type: 'rectangle', x: 920, y: 130, width: 72, height: 30, text: 'NEW', fontSize: 14, ...S, strokeColor: '#2f9e44', backgroundColor: '#d3f9d8' },
  { id: 'old', type: 'rectangle', x: 480, y: 420, width: 200, height: 60, backgroundColor: '#c3fae8', strokeStyle: 'dashed', opacity: 60, text: '결제 동기화\nservice · payment-sync', ...S },
  { id: 'old-removed', type: 'rectangle', x: 480, y: 390, width: 92, height: 30, text: 'REMOVED', fontSize: 14, ...S, strokeColor: '#e03131', backgroundColor: '#ffe3e3' },
  { id: 'a-pay', type: 'arrow', x: 0, y: 0, startElementId: 'order', endElementId: 'pay', endArrowhead: 'arrow', text: '결제 요청\nPOST /payments', ...S },
  { id: 'a-pg', type: 'arrow', x: 0, y: 0, startElementId: 'pay', endElementId: 'pg', endArrowhead: 'arrow', text: '승인 요청 NEW\nPOST /v1/approve', ...S, strokeColor: '#2f9e44' }
];

try {
  for (const deadline = Date.now() + 10000; ;) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* booting */ }
    if (Date.now() > deadline) throw new Error('canvas server did not start');
    await sleep(100);
  }
  const written = await api('POST', '/api/elements/batch', { elements: scene.map(prepareElement) });
  if (written.status !== 200) throw new Error(JSON.stringify(written.json));
  const elements = (await api('GET', '/api/elements')).json.elements;
  const legend = elements.filter(el => el.customData?.archdraw?.legendOf === 'f');
  const words = legend.filter(el => el.type === 'text').sort((a, b) => a.y - b.y || a.x - b.x);
  const sample = kind => legend.find(el => el.id === `f~legend~${kind}~sample`);
  const exported = expandElementsForExport(elements.filter(el => !el.customData?.archdraw?.legendOf));
  const labelColor = id => ({
    stroke: elements.find(el => el.id === id).strokeColor,
    stored: elements.find(el => el.id === id).label?.strokeColor ?? '(none: the tab takes the stroke)',
    exported: exported.find(el => el.containerId === id)?.strokeColor
  });
  const frame = elements.find(el => el.id === 'f');
  console.log(JSON.stringify({
    repo: path.basename(repo),
    legend: words.map(el => {
      const kind = el.id.slice('f~legend~'.length);
      const s = sample(kind);
      return { kind, words: el.text, sample: s && { type: s.type, strokeColor: s.strokeColor, backgroundColor: s.backgroundColor, strokeStyle: s.strokeStyle, opacity: s.opacity } };
    }),
    labels: Object.fromEntries(['pay-changed', 'pay-risk', 'pg-new', 'old-removed', 'a-pg', 'pay'].map(id => [id, labelColor(id)])),
    frameKeeps: { colors: frame.colors, customData: frame.customData ?? null }
  }, null, 2));
} finally {
  child.kill();
  fs.rmSync(sandbox, { recursive: true, force: true });
}
