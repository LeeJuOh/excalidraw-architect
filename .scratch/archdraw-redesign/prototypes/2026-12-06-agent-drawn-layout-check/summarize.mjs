#!/usr/bin/env node
// Throwaway: per run, the alerts of every write response, whether a later
// write touched a cited id ("acted on"), and the final-scene problems.
//
//   node summarize.mjs <run name> [...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const TOOL = 'mcp__plugin_excalidraw-architect_archdraw__';

for (const name of process.argv.slice(2)) {
  const dir = path.join(here, 'runs', name);
  const calls = new Map();
  const order = [];
  for (const line of fs.readFileSync(path.join(dir, 'transcript.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const ev = JSON.parse(line);
    for (const part of ev.message?.content ?? []) {
      if (part.type === 'tool_use') {
        const c = { n: order.length + 1, name: part.name.replace(TOOL, ''), input: part.input, alerts: [] };
        calls.set(part.id, c); order.push(c);
      }
      if (part.type === 'tool_result') {
        const c = calls.get(part.tool_use_id);
        if (!c) continue;
        const texts = (Array.isArray(part.content) ? part.content : [{ type: 'text', text: String(part.content) }]).filter(i => i.type === 'text').map(i => i.text).join('\n');
        const m = texts.match(/Layout problems \(\d+\)[^\n]*\n((?:- [^\n]*\n?)+)/);
        if (m) c.alerts = m[1].trim().split('\n');
        c.error = part.is_error ? texts.slice(0, 200) : undefined;
      }
    }
  }
  const touched = c => {
    const i = c.input ?? {};
    const ids = new Set();
    for (const el of i.elements ?? []) if (el.id) ids.add(el.id);
    for (const k of ['id', 'elementId']) if (i[k]) ids.add(i[k]);
    for (const id of i.elementIds ?? []) ids.add(id);
    return ids;
  };
  const writes = order.filter(c => /create|update|delete|align|distribute|group|duplicate|import|restore|lock/.test(c.name));
  console.log(`\n##### ${name}: ${order.length} calls, ${writes.length} writes`);
  for (const c of order) {
    const ids = touched(c);
    console.log(`#${c.n} ${c.name}${ids.size ? ` [${[...ids].join(',')}]` : ''}${c.error ? ` ERROR ${c.error}` : ''}`);
    for (const a of c.alerts) {
      const cited = [...a.matchAll(/[A-Za-z0-9_-]{2,}/g)].map(x => x[0]).filter(w => order.some(o => touched(o).has(w)));
      const later = writes.filter(w => w.n > c.n && cited.some(id => touched(w).has(id))).map(w => `#${w.n}`);
      console.log(`    ${a}   -> later write on cited id: ${later.join(' ') || 'none'}`);
    }
  }
  const final = JSON.parse(fs.readFileSync(path.join(dir, 'final-problems.json'), 'utf8'));
  console.log(`final atExit ${final.atExit.length}, later ${final.later.length}`);
  for (const p of final.later) console.log('   ', JSON.stringify(p));
  if (JSON.stringify(final.atExit) !== JSON.stringify(final.later)) console.log('  atExit differs:', JSON.stringify(final.atExit));
}
