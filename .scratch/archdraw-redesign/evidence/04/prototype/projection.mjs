// Candidate drawing projection: fields the user edits and the tab never derives.
import fs from 'node:fs';
const LINEAR = new Set(['arrow', 'line']);
const r = n => (typeof n === 'number' ? Math.round(n) : n);
const normText = t => (t ?? '').replace(/\r\n?/g, '\n');
export function drawingProjections(elements) {
  const byId = new Map(elements.map(e => [e.id, e]));
  const labelOf = new Map();
  for (const e of elements) if (e.type === 'text' && e.containerId && byId.has(e.containerId)) labelOf.set(e.containerId, e.originalText ?? e.text);
  const out = new Map();
  for (const e of elements) {
    if (e.isDeleted) continue;
    if (e.type === 'text' && e.containerId && byId.has(e.containerId)) continue;
    const frame = e.type === 'frame' ? e.id : e.frameId;
    if (!frame) continue;
    const label = e.label?.text ?? labelOf.get(e.id);
    let p;
    if (e.type === 'frame') p = [e.id, 'frame', r(e.x), r(e.y), r(e.width), r(e.height), e.name ?? null];
    else if (e.type === 'text') p = [e.id, 'text', normText(e.originalText ?? e.text)];
    else if (LINEAR.has(e.type)) p = [e.id, e.type, e.start?.id ?? e.startBinding?.elementId ?? null, e.end?.id ?? e.endBinding?.elementId ?? null, label === undefined ? null : normText(label), e.strokeColor ?? '#1e1e1e', e.strokeStyle ?? 'solid'];
    else p = [e.id, e.type, r(e.x), r(e.y), r(e.width), label === undefined ? r(e.height) : null, label === undefined ? null : normText(label), e.strokeColor ?? '#1e1e1e', e.backgroundColor ?? 'transparent', r(e.angle ?? 0)];
    if (!out.has(frame)) out.set(frame, []);
    out.get(frame).push(p);
  }
  for (const list of out.values()) list.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return out;
}
if (process.argv[2]) {
  const snaps = JSON.parse(fs.readFileSync(process.argv[2], 'utf-8'));
  const key = s => JSON.stringify([...drawingProjections(s)]);
  for (const [a, b] of [['s0','s1'],['s2','s3'],['s4','s5'],['s5','s6']]) {
    const same = key(snaps[a]) === key(snaps[b]);
    console.log(`${a} (server form) vs ${b} (after tab sync): ${same ? 'same' : 'DIFFERENT'}`);
    if (!same) { const pa = drawingProjections(snaps[a]).get('F'), pb = drawingProjections(snaps[b]).get('F'); for (let i=0;i<Math.max(pa.length,pb.length);i++) if (JSON.stringify(pa[i])!==JSON.stringify(pb[i])) console.log('   ', JSON.stringify(pa[i]), '\n    ', JSON.stringify(pb[i])); }
  }
}
