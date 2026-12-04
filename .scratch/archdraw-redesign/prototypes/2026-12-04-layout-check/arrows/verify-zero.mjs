// THROWAWAY: is "zero hits on real scenes" real?
// 1. For every naive hit on session31, which single rule (added alone on top of naive) removes it.
// 2. Positive control: plant known problems into real scenes and see the all-rules checks report them.
import fs from 'node:fs';
import { buildModel, checkA, checkB, checkB2, ALL_RULES, NAIVE_RULES } from './arrowcheck.mjs';

const DIR = '/Users/leejuo/.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/';
const OUT = process.env.OUT || new URL('./out', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const load = f => JSON.parse(fs.readFileSync(DIR + f, 'utf8')).elements.filter(e => !e.isDeleted);
const keyOf = h => h.kind + ':' + h.arrow + '>' + h.other;
const hits = (els, rules) => { const m = buildModel(els, rules); return [...checkA(m, rules).hits, ...checkB(m, rules).hits, ...checkB2(m, rules).hits]; };

// ---- 1. which rule removes each naive hit ----
const s31 = load('session31-q12-steps-v1.excalidraw');
const naive = hits(s31, NAIVE_RULES);
const removedBy = new Map(naive.map(h => [keyOf(h), []]));
for (const r of Object.keys(ALL_RULES)) {
  const left = new Set(hits(s31, { ...NAIVE_RULES, [r]: ALL_RULES[r] }).map(keyOf));
  for (const h of naive) if (!left.has(keyOf(h))) removedBy.get(keyOf(h)).push(r);
}
const sig = {};
for (const h of naive) { const s = removedBy.get(keyOf(h)).join('+') || 'NONE'; (sig[s] ||= []).push(h); }
console.log('session31 naive hits:', naive.length);
for (const [s, list] of Object.entries(sig).sort((a, b) => b[1].length - a[1].length)) console.log(' ', String(list.length).padStart(4), s, ' e.g.', list.slice(0, 2).map(h => `${h.kind} ${h.arrow}>${h.other}`).join(', '));
fs.writeFileSync(OUT + '/naive-signatures.json', JSON.stringify(Object.fromEntries(Object.entries(sig).map(([s, l]) => [s, l.map(h => ({ kind: h.kind, arrow: h.arrow, other: h.other, at: h.at }))])), null, 1));

// ---- 2. positive control on real scenes ----
const plant = [];
{ // b: put a new box on the middle of a bound arrow in session31
  const els = load('session31-q12-steps-v1.excalidraw');
  const a = els.find(e => e.type === 'arrow' && e.start?.id && e.end?.id && Math.abs(e.points.at(-1)[0]) > 200);
  const mx = a.x + a.points.at(-1)[0] / 2, my = a.y + a.points.at(-1)[1] / 2;
  els.push({ id: 'planted_box', type: 'rectangle', x: mx - 40, y: my - 20, width: 80, height: 40, frameId: a.frameId });
  plant.push({ name: 'b: box on a bound arrow (session31 ' + a.id + ')', want: 'b', els });
}
{ // b2: free text on an arrow line in session31
  const els = load('session31-q12-steps-v1.excalidraw');
  const a = els.filter(e => e.type === 'arrow' && Math.abs(e.points.at(-1)[1]) < 2 && Math.abs(e.points.at(-1)[0]) > 200)[3];
  els.push({ id: 'planted_text', type: 'text', x: a.x + a.points.at(-1)[0] / 2 - 30, y: a.y - 10, text: '재시도 3회', fontSize: 16, fontFamily: 6, frameId: a.frameId });
  plant.push({ name: 'b2: free text on an arrow line (session31 ' + a.id + ')', want: 'b2', els });
}
{ // a: shorten the gap under a labelled arrow so its label spills onto the end box
  const els = load('session19-new-topic-v1.excalidraw');
  const a = els.find(e => e.type === 'arrow' && e.label && e.start?.id && e.end?.id && Math.abs(e.points.at(-1)[1]) < 2);
  const end = els.find(e => e.id === a.end.id);
  const dir = Math.sign(a.points.at(-1)[0]);
  const newLen = 60; const shift = Math.abs(a.points.at(-1)[0]) - newLen;
  end.x -= dir * shift; a.points = [[0, 0], [dir * newLen, a.points.at(-1)[1]]];
  plant.push({ name: 'a: labelled arrow shortened to 60px (session19-new-topic ' + a.id + ' "' + a.label.text + '")', want: 'a', els });
}
{ // a: free text dropped onto a labelled arrow's label
  const els = load('session18-keep-user-edits-v1.excalidraw');
  const a = els.find(e => e.type === 'arrow' && e.label);
  const m = buildModel(els, ALL_RULES).arrows.find(x => x.id === a.id);
  els.push({ id: 'planted_note', type: 'text', x: m.label.x + 4, y: m.label.y + 6, text: '사용자 메모', fontSize: 16, fontFamily: 6, frameId: a.frameId });
  plant.push({ name: 'a: note text on a label (session18-keep-user-edits ' + a.id + ')', want: 'a', els });
}
for (const p of plant) {
  const h = hits(p.els, ALL_RULES).filter(x => x.other?.startsWith('planted') || x.arrow && p.name.includes(x.arrow));
  console.log(h.some(x => x.kind === p.want) ? 'CAUGHT ' : 'MISSED ', p.name, '->', h.map(x => `${x.kind} ${x.arrow}>${x.other}`).join(', ') || 'nothing');
}
