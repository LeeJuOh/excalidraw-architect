#!/usr/bin/env node
// How long one parts pass (planParts over the whole scene) takes on the probe
// scene, which the server runs after every write and the tab on every change.
// Runs it as is (no parts), then with some rectangles turned into
// cylinders whose lines are already fitted (the pass finds nothing to change).
//
//   npm run build:server && node .scratch/archdraw-redesign/evidence/06/probe-plan.mjs <snapshot.json>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const { planParts, decorationFor, planIsEmpty } = await import(pathToFileURL(path.join(repo, 'dist/core/parts.js')).href);
const snapshot = JSON.parse(fs.readFileSync(process.argv[2], 'utf-8'));
const plain = snapshot.elements ?? snapshot;

const withParts = [];
for (const el of plain) {
  if (el.type === 'rectangle' && !el.isDeleted && withParts.length % 7 === 0) {
    const body = { ...el, strokeColor: 'transparent', backgroundColor: 'transparent', customData: { archdraw: { part: 'cylinder' } } };
    withParts.push(decorationFor(body), body);
  } else withParts.push(el);
}

function time(elements, runs = 51) {
  for (let i = 0; i < 5; i++) planParts(elements);
  const ms = [];
  for (let i = 0; i < runs; i++) {
    const t = process.hrtime.bigint();
    const plan = planParts(elements);
    ms.push(Number(process.hrtime.bigint() - t) / 1e6);
    if (!planIsEmpty(plan)) throw new Error('the probe scene should need no change');
  }
  ms.sort((a, b) => a - b);
  return { elements: elements.length, runs, medianMs: +ms[runs >> 1].toFixed(3), minMs: +ms[0].toFixed(3), maxMs: +ms[runs - 1].toFixed(3) };
}

const parts = withParts.filter(el => el.customData?.archdraw?.part).length;
console.log(JSON.stringify({ node: process.version, noParts: time(plain), [`with${parts}Cylinders`]: time(withParts) }, null, 1));
