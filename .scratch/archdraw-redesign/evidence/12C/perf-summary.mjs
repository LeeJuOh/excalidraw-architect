#!/usr/bin/env node
// Summarises perf.sh output: per mode and side the five medians, their
// median and range; a mode fails when the branch median is above main's
// highest run.
//
//   node perf-summary.mjs perf.jsonl
import fs from 'node:fs';

const rows = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
for (const mode of ['update', 'sync']) {
  const of = side => rows.filter(r => r.mode === mode && r.side === side).map(r => r.medianMs);
  const main = of('main');
  const branch = of('branch');
  const verdict = median(branch) > Math.max(...main) ? 'FAIL' : 'pass';
  console.log(`${mode}: main ${main.join(', ')} ms (median ${median(main)}, ${Math.min(...main)}–${Math.max(...main)}); ` +
    `branch ${branch.join(', ')} ms (median ${median(branch)}, ${Math.min(...branch)}–${Math.max(...branch)}); ` +
    `store ${rows.find(r => r.mode === mode && r.side === 'main')?.storeElements} / ${rows.find(r => r.mode === mode && r.side === 'branch')?.storeElements} elements; ${verdict}`);
}
