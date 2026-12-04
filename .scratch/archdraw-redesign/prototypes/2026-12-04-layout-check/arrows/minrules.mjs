// THROWAWAY: smallest rule set that keeps the fixture perfect (bar the unchecked elbow case) and real scenes at zero.
import fs from 'node:fs';
import { buildModel, checkA, checkB, checkB2, ALL_RULES, NAIVE_RULES } from './arrowcheck.mjs';
const OUT = process.env.OUT || new URL('./out', import.meta.url).pathname; // run run-arrows.mjs and real-arrows.mjs first
const DIR = '/Users/leejuo/.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/';
const real = JSON.parse(fs.readFileSync(OUT + '/real-result.json', 'utf8')).report.scenes.map(r => JSON.parse(fs.readFileSync(DIR + r.scene, 'utf8')).elements.filter(e => !e.isDeleted));
const fx = JSON.parse(fs.readFileSync(OUT + '/fixture-stored.json', 'utf8'));
const { fixtureCases } = await import('./fixture-arrows.mjs');
const caseOf = new Map(); for (const c of fixtureCases) for (const e of c.els) caseOf.set(e.id, c);
const count = (els, rules) => { const m = buildModel(els, rules); const b = checkB(m, rules); const hb = new Set(b.hits.map(h => h.arrow + '|' + h.other));
  return [...checkA(m, rules).hits, ...b.hits, ...checkB2(m, rules).hits.filter(h => !(h.other.endsWith('#label') && hb.has(h.arrow + '|' + h.other.replace('#label', ''))))]; };
const evalRules = rules => {
  const realHits = real.reduce((s, els) => s + count(els, rules).length, 0);
  const hits = count(fx, rules); const pred = new Map();
  for (const h of hits) { const c = caseOf.get(h.arrow) ?? caseOf.get(h.other.replace('#label', '')); (pred.get(c.id) ?? pred.set(c.id, new Set()).get(c.id)).add(h.kind); }
  let miss = 0, fa = 0; for (const c of fixtureCases) for (const k of ['a', 'b', 'b2']) { const e = c.expect.includes(k), p = pred.get(c.id)?.has(k); if (e && !p) miss++; if (!e && p) fa++; }
  return { realHits, miss, fa };
};
const names = Object.keys(ALL_RULES);
let best = null;
for (let mask = 0; mask < 1 << names.length; mask++) {
  const on = names.filter((_, i) => mask & (1 << i)); const rules = { ...NAIVE_RULES }; for (const n of on) rules[n] = ALL_RULES[n];
  const r = evalRules(rules);
  if (r.realHits === 0 && r.fa === 0 && r.miss <= 1 && (!best || on.length < best.on.length)) best = { on, ...r };
}
console.log('smallest set:', JSON.stringify(best));
const all = names.filter(n => true); console.log('all rules:', JSON.stringify(evalRules(ALL_RULES)));
// every set of that size that passes
const k = best.on.length; const passing = [];
for (let mask = 0; mask < 1 << names.length; mask++) { const on = names.filter((_, i) => mask & (1 << i)); if (on.length !== k) continue; const rules = { ...NAIVE_RULES }; for (const n of on) rules[n] = ALL_RULES[n]; const r = evalRules(rules); if (r.realHits === 0 && r.fa === 0 && r.miss <= 1) passing.push(on.join('+')); }
console.log('all passing sets of size', k, passing);
