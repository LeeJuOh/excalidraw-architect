// THROWAWAY arrow checks for the layout-check prototype (variant A+: server
// store + per-char width table). Not production code.
//   (a)  bound arrow label overlaps a shape or another text
//   (b)  arrow segment passes through a shape that is neither its start nor end
//   (b2) arrow segment crosses a text (free text, box label, other arrow label)
// `rules` switches the noise rules on and off so their effect can be counted.
import { wrap, ESTIMATORS } from '../textlayout.mjs';
import { fromServer, Core } from '../variantA.mjs';

const est = ESTIMATORS.table;
export const ALL_RULES = {
  outline: true,     // ellipse/diamond by real outline, not bounding box
  inferEnds: true,   // unbound end: shapes within 12 px of the end point are its ends
  groupMates: true,  // shapes sharing a group with an end shape count as the end
  containers: true,  // shapes holding an end point (boundary, frame-like box) are skipped
  minChord: 6,       // px of the segment that must lie inside the shape (0 = any)
  inset: 2,          // shape shrunk by this many px before the test
  skipElbow: true,   // unbound elbow arrow with non-orthogonal points: tab reroutes it, skip
  curve: true,       // curved arrow sampled along its spline, not its corner points
  regions: true,     // a shape that fully holds another shape is a region: crossing its border is not (b)
  glyphPad: true     // text boxes lose their line-height padding top and bottom before any test
};
export const NAIVE_RULES = { outline: false, inferEnds: false, groupMates: false, containers: false, minChord: 0, inset: 0, skipElbow: false, curve: false, regions: false, glyphPad: false };

const pts = e => (e.points || []).map(p => (Array.isArray(p) ? p : [p.x, p.y]));
const isOrtho = P => P.every((p, i) => i === 0 || Math.abs(p[0] - P[i - 1][0]) < 0.6 || Math.abs(p[1] - P[i - 1][1]) < 0.6);

// rough.js curve(): Catmull-Rom (tightness 0) as one cubic per segment
function bezierSegs(P) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] ?? P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] ?? P[i + 1];
    out.push([p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2]);
  }
  return out;
}
const bez = ([a, b, c, d], t) => { const u = 1 - t; return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); };
function bezMidByLength(seg) {
  const N = 40, s = []; let L = 0, prev = seg[0]; s.push([0, prev]);
  for (let i = 1; i <= N; i++) { const p = bez(seg, i / N); L += Math.hypot(p[0] - prev[0], p[1] - prev[1]); s.push([L, p]); prev = p; }
  for (const [l, p] of s) if (l >= L / 2) return p;
  return seg[3];
}

// Path as the tab draws it, from stored fields only.
export function arrowPath(e, rules = ALL_RULES) {
  const P = pts(e).map(([px, py]) => [e.x + px, e.y + py]);
  if (P.length < 2) return null;
  const bound = !!(e.start?.id || e.end?.id || e.startElementId || e.endElementId || e.startBinding || e.endBinding);
  // Probe: the tab keeps a bound elbow arrow straight, but reroutes an unbound
  // one with non-orthogonal points into an orthogonal path the server never sees.
  if (e.elbowed && !bound && !isOrtho(P) && rules.skipElbow) return { P, line: P, anchor: null, unchecked: 'elbow' };
  const curved = !!e.roundness && !e.elbowed && P.length > 2;
  let line = P, anchor;
  const n = P.length;
  if (curved && rules.curve) {
    const segs = bezierSegs(P); line = [P[0]];
    for (const s of segs) for (let i = 1; i <= 12; i++) line.push(bez(s, i / 12));
  }
  if (n % 2 === 1) anchor = P[(n - 1) / 2];
  else {
    const i = n / 2 - 1;
    anchor = curved ? bezMidByLength(bezierSegs(P)[i]) : [(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2];
  }
  const xs = pts(e).map(p => p[0]);
  return { P, line, anchor, width: Math.max(...xs) - Math.min(...xs) };
}

// Excalidraw 0.18: wrap at max(0.7 * arrow width, 11 * fontSize), centre on the anchor.
export function arrowLabelBox(path, text, fontSize = 14, fam = 6) {
  if (!path?.anchor || !text) return null;
  const maxW = Math.max(0.7 * path.width, 11 * fontSize);
  const r = wrap(text, fontSize, fam, maxW, est);
  let w = 0; for (const l of r.lines) { let lw = 0; for (const ch of l) lw += est.charEm(ch, fam) * fontSize; w = Math.max(w, lw); }
  const h = r.lines.length * fontSize * est.lineHeight(fam);
  return { x: path.anchor[0] - w / 2, y: path.anchor[1] - h / 2, w, h, lines: r.lines.length };
}

// ---------- shape outlines ----------
function shrink(s, d) { return { ...s, x: s.x + d, y: s.y + d, w: Math.max(0, s.w - 2 * d), h: Math.max(0, s.h - 2 * d) }; }
const kindOf = (s, rules) => (rules.outline && (s.type === 'ellipse' || s.type === 'diamond') ? s.type : 'rect');

// t-interval of segment a->b inside shape, as [t0, t1] or null
function clip(a, b, s, kind) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  if (kind === 'ellipse') {
    const rx = s.w / 2, ry = s.h / 2; if (rx <= 0 || ry <= 0) return null;
    const cx = s.x + rx, cy = s.y + ry;
    const ox = (a[0] - cx) / rx, oy = (a[1] - cy) / ry, vx = dx / rx, vy = dy / ry;
    const A = vx * vx + vy * vy, B = 2 * (ox * vx + oy * vy), C = ox * ox + oy * oy - 1;
    if (A === 0) return C <= 0 ? [0, 1] : null;
    const D = B * B - 4 * A * C; if (D <= 0) return null;
    const r = Math.sqrt(D), t0 = Math.max(0, (-B - r) / (2 * A)), t1 = Math.min(1, (-B + r) / (2 * A));
    return t1 > t0 ? [t0, t1] : null;
  }
  // convex polygon (rect or diamond), Cyrus-Beck
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  const poly = kind === 'diamond'
    ? [[cx, s.y], [s.x + s.w, cy], [cx, s.y + s.h], [s.x, cy]]
    : [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]];
  let t0 = 0, t1 = 1;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const nx = q[1] - p[1], ny = p[0] - q[0]; // outward for clockwise screen order
    const num = nx * (p[0] - a[0]) + ny * (p[1] - a[1]), den = nx * dx + ny * dy;
    if (den === 0) { if (num < 0) return null; continue; }
    const t = num / den;
    if (den < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 >= t1) return null;
  }
  return [t0, t1];
}
function chordInside(line, s, kind) {
  let L = 0, at = null;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], r = clip(a, b, s, kind);
    if (!r) continue;
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    L += (r[1] - r[0]) * seg;
    if (!at) { const t = (r[0] + r[1]) / 2; at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  }
  return { L, at };
}
const pointIn = (p, s, kind, pad = 0) => {
  const g = shrink(s, -pad);
  if (kind === 'ellipse') { const rx = g.w / 2, ry = g.h / 2; return rx > 0 && ry > 0 && ((p[0] - g.x - rx) / rx) ** 2 + ((p[1] - g.y - ry) / ry) ** 2 <= 1; }
  if (kind === 'diamond') { const rx = g.w / 2, ry = g.h / 2; return rx > 0 && ry > 0 && Math.abs(p[0] - g.x - rx) / rx + Math.abs(p[1] - g.y - ry) / ry <= 1; }
  return p[0] >= g.x && p[0] <= g.x + g.w && p[1] >= g.y && p[1] <= g.y + g.h;
};
// rectangle (label box) meets shape outline: exact for ellipse and diamond
function rectMeets(r, s, kind, minPx = 1) {
  const ix = Math.min(r.x + r.w, s.x + s.w) - Math.max(r.x, s.x), iy = Math.min(r.y + r.h, s.y + s.h) - Math.max(r.y, s.y);
  if (ix < minPx || iy < minPx) return false;
  if (kind === 'rect') return true;
  const rx = s.w / 2, ry = s.h / 2, cx = s.x + rx, cy = s.y + ry;
  const gx = (v) => Math.max(0, Math.max(r.x - v, v - (r.x + r.w))), gy = (v) => Math.max(0, Math.max(r.y - v, v - (r.y + r.h)));
  const ddx = gx(cx) / rx, ddy = gy(cy) / ry;
  return kind === 'ellipse' ? ddx * ddx + ddy * ddy < 1 : ddx + ddy < 1;
}
const glyphs = (t, rules) => (rules.glyphPad && t.pad ? { ...t, y: t.y + t.pad, h: Math.max(0, t.h - 2 * t.pad) } : t);
const containsBox = (o, i, tol = 0.5) => i.x >= o.x - tol && i.y >= o.y - tol && i.x + i.w <= o.x + o.w + tol && i.y + i.h <= o.y + o.h + tol;
const boxOverlap = (a, b) => [Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)];

// ---------- scene model ----------
// Accepts both stored forms of an arrow label: `label` on the arrow (agent
// write) and a text with containerId (after a browser sync).
export function buildModel(elements, rules = ALL_RULES, opts = {}) {
  const byId = new Map(elements.map(e => [e.id, e]));
  const items = fromServer(elements, 'table');
  const shapes = items.filter(i => i.kind === 'shape');
  shapes.byId = new Map(shapes.map(x => [x.id, x]));
  const textOf = new Map(elements.filter(x => x.type === 'text' && x.containerId).map(x => [x.containerId, x]));
  const texts = items.filter(i => i.kind === 'text' || i.kind === 'label');
  // synced box labels (variantA drops containerId texts)
  for (const e of elements) {
    if (e.type !== 'text' || !e.containerId) continue;
    const c = byId.get(e.containerId);
    if (!c || c.type === 'arrow' || c.type === 'line' || !e.width) continue;
    texts.push({ id: c.id + '#label', kind: 'label', x: e.x, y: e.y, w: e.width, h: e.height, containerId: c.id, groups: c.groupIds || [] });
  }
  const syncedLabel = new Map();
  for (const e of elements) if (e.type === 'text' && e.containerId && byId.get(e.containerId)?.type === 'arrow') syncedLabel.set(e.containerId, e);
  const arrows = [];
  for (const e of elements) {
    if (e.type !== 'arrow' || e.isDeleted) continue;
    const path = arrowPath(e, rules);
    if (!path) continue;
    const sl = syncedLabel.get(e.id);
    const text = e.label?.text ?? e.text ?? sl?.originalText ?? sl?.text;
    const fs = e.label?.fontSize ?? sl?.fontSize ?? 14, fam = e.label?.fontFamily ?? sl?.fontFamily ?? 6;
    const ids = [e.start?.id, e.startElementId, e.startBinding?.elementId, e.end?.id, e.endElementId, e.endBinding?.elementId].filter(Boolean);
    const startBound = !!(e.start?.id || e.startElementId || e.startBinding?.elementId), endBound = !!(e.end?.id || e.endElementId || e.endBinding?.elementId);
    const label = opts.tabLabels && sl?.width ? { x: sl.x, y: sl.y, w: sl.width, h: sl.height } : text ? arrowLabelBox(path, text, fs, fam) : null;
    arrows.push({ id: e.id, e, path, text, fs, fam, label, ends: new Set(ids), startBound, endBound, groups: e.groupIds || [], frameId: e.frameId });
  }
  for (const a of arrows) if (a.label) texts.push({ id: a.id + '#label', kind: 'arrowlabel', ...a.label, arrowId: a.id, groups: a.groups, fs: a.fs, fam: a.fam });
  // line-height padding: the glyphs fill about fontSize of each line box
  const famOf = v => (typeof v === 'number' ? v : /comic|mono/i.test(String(v)) ? 8 : 6);
  for (const t of texts) {
    let fs = t.fs, fam = t.fam;
    if (fs === undefined) {
      const el = byId.get(t.id) ?? byId.get(t.containerId);
      const synced = t.containerId ? textOf.get(t.containerId) : null;
      fs = (t.kind === 'text' ? el?.fontSize : el?.label?.fontSize ?? synced?.fontSize) ?? 16;
      fam = famOf((t.kind === 'text' ? el?.fontFamily : el?.label?.fontFamily ?? synced?.fontFamily) ?? 6);
    }
    t.pad = Math.max(0, (est.lineHeight(fam) - 1) * fs / 2);
  }
  // regions: shapes that fully hold another shape (boundaries, domain boxes)
  const regions = new Set();
  const byX = [...shapes].sort((p, q) => p.x - q.x);
  const lb = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m].x < x) lo = m + 1; else hi = m; } return lo; };
  for (const o of byX) for (let k = lb(byX, o.x - 0.5); k < byX.length; k++) { const i = byX[k]; if (i.x > o.x + o.w) break; if (i !== o && i.w * i.h < o.w * o.h && containsBox(o, i)) { regions.add(o.id); break; } }
  return { shapes, texts, arrows, byId, regions };
}

// Sort shapes by x for a cheap broad phase.
function index(list) {
  const s = [...list].sort((a, b) => a.x - b.x);
  const maxW = Math.max(0, ...s.map(t => t.w));
  return (box) => {
    const out = [];
    let lo = 0, hi = s.length; const x0 = box.x - maxW; // first item that can still reach box.x
    while (lo < hi) { const m = (lo + hi) >> 1; if (s[m].x < x0) lo = m + 1; else hi = m; }
    for (let i = lo; i < s.length; i++) { const t = s[i]; if (t.x > box.x + box.w) break; if (t.x + t.w >= box.x && t.y <= box.y + box.h && t.y + t.h >= box.y) out.push(t); }
    return out;
  };
}
const bboxOf = (line, pad = 0) => { const xs = line.map(p => p[0]), ys = line.map(p => p[1]); const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad; return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y }; };

// End shapes of an arrow plus everything the rules exempt with them.
function exemptFor(a, shapes, near, rules) {
  const ex = new Set(a.ends);
  const P = a.path.P, endPts = [];
  if (!a.startBound) endPts.push(P[0]);
  if (!a.endBound) endPts.push(P[P.length - 1]);
  const cand = near(bboxOf(P, 14));
  if (rules.inferEnds) for (const p of endPts) for (const s of cand) if (pointIn(p, s, kindOf(s, rules), 12)) ex.add(s.id);
  if (rules.containers) for (const p of [P[0], P[P.length - 1]]) for (const s of cand) if (pointIn(p, s, kindOf(s, rules), 0)) ex.add(s.id);
  if (rules.groupMates) {
    const g = new Set(a.groups);
    for (const id of ex) for (const x of shapes.byId?.get(id)?.groups ?? []) g.add(x);
    for (const s of cand) if (s.groups.some(x => g.has(x))) ex.add(s.id);
  }
  return ex;
}

export function checkB(model, rules = ALL_RULES) {
  const { shapes, arrows } = model, near = index(shapes), out = [], unchecked = [];
  for (const a of arrows) {
    if (a.path.unchecked) { unchecked.push(a.id); continue; }
    const ex = exemptFor(a, shapes, near, rules);
    for (const s of near(bboxOf(a.path.line, 1))) {
      if (ex.has(s.id)) continue;
      if (rules.regions && model.regions.has(s.id)) continue;
      const kind = kindOf(s, rules);
      const { L, at } = chordInside(a.path.line, shrink(s, rules.inset), kind);
      if (L > 0 && L >= rules.minChord) out.push({ kind: 'b', arrow: a.id, other: s.id, chord: Math.round(L), at });
    }
  }
  return { hits: out, unchecked };
}

export function checkB2(model, rules = ALL_RULES) {
  const { shapes, texts, arrows } = model, near = index(texts), nearS = index(shapes), out = [];
  for (const a of arrows) {
    if (a.path.unchecked) continue;
    const ex = exemptFor(a, shapes, nearS, rules);
    const P = a.path.P, endPts = [];
    if (!a.startBound) endPts.push(P[0]);
    if (!a.endBound) endPts.push(P[P.length - 1]);
    for (const t of near(bboxOf(a.path.line, 1))) {
      if (t.arrowId === a.id) continue; // own label: Excalidraw cuts the line under it
      if (t.containerId && ex.has(t.containerId)) continue;
      if (rules.groupMates && t.groups?.some(g => a.groups.includes(g) || [...ex].some(id => model.byId.get(id)?.groupIds?.includes(g)))) continue;
      if (rules.inferEnds && endPts.some(p => pointIn(p, t, 'rect', 12))) continue; // arrow points at this text
      const { L, at } = chordInside(a.path.line, shrink(glyphs(t, rules), rules.inset ? 1 : 0), 'rect');
      if (L > 0 && L >= Math.min(rules.minChord, 4)) out.push({ kind: 'b2', arrow: a.id, other: t.id, chord: Math.round(L), at });
    }
  }
  return { hits: out };
}

export function checkA(model, rules = ALL_RULES) {
  const { shapes, texts, arrows } = model, nearS = index(shapes), nearT = index(texts), out = [];
  for (const a of arrows) {
    if (!a.label || a.path.unchecked) continue;
    const L = glyphs({ ...a.label, pad: a.label.h ? Math.max(0, (est.lineHeight(a.fam) - 1) * a.fs / 2) : 0 }, rules);
    const ends = new Set(a.ends);
    if (rules.inferEnds) for (const id of exemptFor(a, shapes, nearS, { ...rules, containers: false, groupMates: false })) ends.add(id);
    for (const s of nearS(L)) {
      if (s.groups.some(g => a.groups.includes(g))) continue;
      const kind = kindOf(s, rules);
      if (!rectMeets(L, s, kind, 1)) continue;
      if (!ends.has(s.id) && containsBox(s, L)) continue; // label sits inside a boundary: fine
      out.push({ kind: 'a', arrow: a.id, other: s.id, by: boxOverlap(L, s).map(Math.round), at: [L.x + L.w / 2, L.y + L.h / 2] });
    }
    for (const t of nearT(L)) {
      if (t.arrowId === a.id) continue;
      if (t.groups?.some(g => a.groups.includes(g))) continue;
      const [ix, iy] = boxOverlap(L, glyphs(t, rules));
      if (ix >= 1 && iy >= 1) out.push({ kind: 'a', arrow: a.id, other: t.id, by: [Math.round(ix), Math.round(iy)], at: [L.x + L.w / 2, L.y + L.h / 2] });
    }
  }
  return { hits: out };
}

export { Core };
