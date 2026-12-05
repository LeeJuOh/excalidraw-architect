#!/usr/bin/env node
// Compares two builds of the layout check on saved scenes: the full check, and
// every one-element write plus random written sets. Exits 1 on any difference.
//   node same-results.mjs <old dist> <new dist> <scene.json | snapshot.excalidraw>...
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const [,, OLD, NEW, ...files] = process.argv;
const oldCheck = await import(path.join(OLD, 'core', 'layout-check.js'));
const newCheck = await import(path.join(NEW, 'core', 'layout-check.js'));
let scenes = 0, writes = 0, problems = 0;
for (const file of files) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const els = (Array.isArray(raw) ? raw : raw.elements).filter(el => !el.isDeleted);
  const full = newCheck.findLayoutProblems(els);
  assert.deepEqual(full, oldCheck.findLayoutProblems(els), `${file}: full check`);
  problems += full.length;
  const store = new Map(els.map(el => [el.id, el]));
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const sets = [...els.map(el => [el.id]), ...Array.from({ length: 30 }, () => els.filter(() => rnd() < 0.05).map(el => el.id))];
  for (const written of sets) assert.deepEqual(newCheck.layoutProblemsFor(written, store), oldCheck.layoutProblemsFor(written, store), `${file}: written ${written.slice(0, 5)}`);
  writes += sets.length;
  scenes++;
}
console.log(`same results on ${scenes} scenes: ${writes} written sets, ${problems} problems in the full checks`);
