#!/usr/bin/env node
// The probe scene of task 07 with fill meanings: each frame names the two
// light fills its shapes use most (fills a write would refuse are skipped).
// Run the probe with PROBE_SCENE=<out> and PROBE_DUMP=<dump>, then read the
// dump to see how many drawings list a fill.
//
//   node color-scene.mjs <out.json>
//   node color-scene.mjs --count <dump.json>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

if (process.argv[2] === '--count') {
  const els = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).elements;
  const frames = els.filter(el => el.type === 'frame' && Array.isArray(el.customData?.archdraw?.colors) && el.customData.archdraw.colors.length > 0);
  const listing = frames.filter(f => els.some(el => el.id.startsWith(`${f.id}~legend~fill-`) && el.type === 'text'));
  console.log(JSON.stringify({ framesWithMeanings: frames.length, framesListingAFill: listing.length,
    fillEntries: els.filter(el => /~legend~fill-[0-9a-f]{6}$/.test(el.id)).length }));
  process.exit(0);
}

const SNAPSHOT = path.join(os.homedir(), '.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/session31-q12-steps-v1.excalidraw');
const RESERVED = new Set(['#1e1e1e', '#f1f3f5', '#ffffff', '#2f9e44', '#d3f9d8', '#1971c2', '#d0ebff', '#e03131', '#ffe3e3', '#7048e8', '#e5dbff', '#e67700', '#fff3bf', '#c2255c', '#ffdeeb']);
const scene = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
const els = scene.elements.filter(el => !el.isDeleted);
for (const frame of els.filter(el => el.type === 'frame')) {
  const counts = new Map();
  for (const el of els) {
    if (el.frameId !== frame.id || !['rectangle', 'ellipse', 'diamond'].includes(el.type)) continue;
    const fill = String(el.backgroundColor ?? '').toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(fill) && !RESERVED.has(fill)) counts.set(fill, (counts.get(fill) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([fill], i) => [fill, `영역 ${i + 1}`]);
  if (top.length > 0) frame.customData = { ...frame.customData, archdraw: { ...frame.customData?.archdraw, colors: top } };
}
fs.writeFileSync(process.argv[2], JSON.stringify({ ...scene, elements: els }));
console.log(`frames with meanings: ${els.filter(el => el.type === 'frame' && el.customData?.archdraw?.colors).length}`);
