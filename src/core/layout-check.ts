import { annotationOf, planAnnotations } from './annotations.js';
import { ServerElement, DEFAULT_FONT_SIZE, defaultLabelFontSize } from '../types.js';
import { Box, grownContainerHeight, layoutArrowLabel, layoutBoxLabel, lineHeightOf, measureLines } from './text-layout.js';
import logger from '../utils/logger.js';
import { absolutePoints, isCurved, labelAnchor, pathSegments, type Point } from './arrow-path.js';
import { containsBox, findRegions, holds } from './regions.js';
import { legendOf } from './legend.js';
import { decorationOf } from './parts.js';

// Layout problems a draw request leaves on the canvas: boxes that overlap,
// labels that do not fit, members the frame cuts off, text on top of other
// things, and arrows through boxes or text. The canvas server computes them
// from the stored scene, the way the tab will lay it out, so the agent can fix
// them before it shows the drawing. One drawing is one frame (or all elements
// outside frames); elements of different drawings are never compared.

// Every id is an element id the agent can pass to update_element. A box label
// is reported by its container, an arrow label by its arrow.
export type LayoutProblem =
  | { kind: 'change_badge_overlap'; id: string }
  | { kind: 'risk_badge_overlap'; id: string }
  | { kind: 'overlap'; ids: [string, string] }
  | { kind: 'label_overflow'; id: string }
  | { kind: 'outside_frame'; id: string; frameId: string }
  | { kind: 'text_overlap'; textId: string; otherId: string }
  | { kind: 'arrow_label_overlap'; arrowId: string; otherId: string }
  | { kind: 'arrow_label_hides_line'; arrowId: string }
  | { kind: 'arrow_through_shape'; arrowId: string; shapeId: string }
  | { kind: 'arrow_through_text'; arrowId: string; textId: string }
  | { kind: 'arrow_unchecked'; arrowId: string };

// ---- scene model ----

type Outline = 'rect' | 'ellipse' | 'diamond';

interface Shape extends Box {
  id: string;
  outline: Outline;
  groups: string[];
}

interface Text extends Box {
  // The free text itself, or the container or arrow that owns the label.
  id: string;
  role: 'free' | 'box' | 'arrow';
  groups: string[];
  // Line-height padding above and below the glyphs.
  pad: number;
}

interface Arrow {
  id: string;
  points: Point[];
  // The path the tab draws; null when the tab reroutes the arrow itself.
  line: Point[] | null;
  ends: Set<string>;
  startBound: boolean;
  endBound: boolean;
  groups: string[];
  label: Text | null;
}

interface LabelFit {
  id: string;
  grew: number;
  midword: boolean;
}

interface Member extends Box {
  id: string;
}

interface ElementModel {
  shape?: Shape;
  text?: Text;
  arrow?: Arrow;
  fit?: LabelFit;
  member?: Member;
  frame?: Member;
  extent: Box | null;
}

interface SceneModel {
  shapes: Shape[];
  texts: Text[];
  arrows: Arrow[];
  fits: LabelFit[];
  members: Member[];
  frame: Member | null;
  // A shape that holds another shape: a boundary or a domain box.
  isRegion: (shape: Shape) => boolean;
  groupsOf: (id: string) => string[];
}

type Lookup = (id: string) => ServerElement | undefined;

// Arrow fields the store keeps but ServerElement does not name.
interface LinearFields {
  elbowed?: boolean;
  startBinding?: { elementId?: string } | null;
  endBinding?: { elementId?: string } | null;
}

const SHAPE_TYPES = new Set(['rectangle', 'ellipse', 'diamond', 'image']);
const LINEAR_TYPES = new Set(['arrow', 'line', 'freedraw']);

const isLive = (el: ServerElement | undefined): el is ServerElement => !!el && !el.isDeleted;

function ownerOf(el: ServerElement, get: Lookup): ServerElement | undefined {
  if (!el.containerId) return undefined;
  const owner = get(el.containerId);
  return isLive(owner) ? owner : undefined;
}

// The bound text of a box or arrow, the form a browser sync stores a label in.
function boundLabelOf(el: ServerElement, get: Lookup): ServerElement | undefined {
  for (const bound of el.boundElements ?? []) {
    if (bound.type !== 'text') continue;
    const text = get(bound.id);
    if (isLive(text) && text.containerId === el.id) return text;
  }
  return undefined;
}

interface StoredLabel {
  text: string;
  fontSize: number;
  fontFamily: string | number | undefined;
}

// The label of a box or arrow. It is stored either as `label` (agent write) or
// as a bound text (browser sync).
function labelOf(el: ServerElement, get: Lookup): StoredLabel | undefined {
  const synced = el.label ? undefined : boundLabelOf(el, get);
  const text = el.label?.text ?? synced?.originalText ?? synced?.text;
  if (!text) return undefined;
  return {
    text,
    fontSize: el.label?.fontSize ?? synced?.fontSize ?? defaultLabelFontSize(el.type),
    fontFamily: el.label?.fontFamily ?? synced?.fontFamily
  };
}

// The tallest a label can lay out: wrapping starts at most one line per
// character.
const labelHeightBound = ({ text, fontSize, fontFamily }: StoredLabel): number =>
  (String(text).length + 1) * fontSize * lineHeightOf(fontFamily);

// Frame id of the drawing an element belongs to; '' for elements outside
// frames. A bound text goes wherever its frameId says: it is read through its
// container, never on its own.
const drawingOf = (el: ServerElement): string => (el.type === 'frame' ? el.id : el.frameId ?? '');

function boxOfPoints(points: Point[]): Box {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function unionBoxes(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map(b => b.x));
  const y = Math.min(...boxes.map(b => b.y));
  return { x, y, w: Math.max(...boxes.map(b => b.x + b.w)) - x, h: Math.max(...boxes.map(b => b.y + b.h)) - y };
}

const textPad = (fontSize: number, fontFamily: string | number | undefined): number =>
  Math.max(0, ((lineHeightOf(fontFamily) - 1) * fontSize) / 2);

const isOrthogonal = (P: Point[]): boolean =>
  P.every((p, i) => i === 0 || Math.abs(p[0] - P[i - 1]![0]) < 0.6 || Math.abs(p[1] - P[i - 1]![1]) < 0.6);

function arrowModel(el: ServerElement, get: Lookup): ElementModel {
  const P = absolutePoints(el);
  if (P.length < 2) return { extent: null };
  const linear = el as ServerElement & LinearFields;
  const startId = el.start?.id ?? linear.startBinding?.elementId;
  const endId = el.end?.id ?? linear.endBinding?.elementId;
  const ends = new Set([startId, endId].filter((id): id is string => !!id));
  const startBound = !!(el.start?.id || linear.startBinding);
  const endBound = !!(el.end?.id || linear.endBinding);
  const groups = el.groupIds ?? [];
  // The tab reroutes an unbound elbow arrow whose points are not orthogonal;
  // its real path never reaches the server.
  if (linear.elbowed && !startBound && !endBound && !isOrthogonal(P)) {
    const member = { id: el.id, ...boxOfPoints(P) };
    return { arrow: { id: el.id, points: P, line: null, ends, startBound, endBound, groups, label: null }, member, extent: member };
  }
  const curved = isCurved(linear, P);
  const line = pathSegments(P, curved);
  const anchor = labelAnchor(P, curved);
  let label: Text | null = null;
  const stored = labelOf(el, get);
  if (stored) {
    const { text, fontSize, fontFamily } = stored;
    const width = boxOfPoints(P).w;
    label = { ...layoutArrowLabel(anchor, width, text, fontSize, fontFamily), id: el.id, role: 'arrow', groups, pad: textPad(fontSize, fontFamily) };
  }
  const member = { id: el.id, ...boxOfPoints(line) };
  return {
    arrow: { id: el.id, points: P, line, ends, startBound, endBound, groups, label },
    member,
    ...(label ? { text: label } : {}),
    extent: unionBoxes(label ? [member, label] : [member])
  };
}

function shapeModel(el: ServerElement, get: Lookup): ElementModel {
  const outline: Outline = el.type === 'ellipse' ? 'ellipse' : el.type === 'diamond' ? 'diamond' : 'rect';
  const groups = el.groupIds ?? [];
  const width = el.width ?? 0;
  let height = el.height ?? 0;
  // The tab lays the label out for the box's current size.
  const stored = labelOf(el, get);
  let label: Text | undefined;
  let fit: LabelFit | undefined;
  if (stored) {
    const { text, fontSize, fontFamily } = stored;
    const layout = layoutBoxLabel({ type: el.type, x: el.x, y: el.y, width, height }, text, fontSize, fontFamily);
    fit = { id: el.id, grew: layout.height - height, midword: layout.midword };
    height = layout.height;
    label = { ...layout.box, id: el.id, role: 'box', groups, pad: textPad(fontSize, fontFamily) };
  }
  const shape: Shape = { id: el.id, outline, groups, x: el.x, y: el.y, w: width, h: height };
  return {
    shape,
    member: { id: el.id, x: shape.x, y: shape.y, w: shape.w, h: shape.h },
    ...(label ? { text: label, fit } : {}),
    extent: unionBoxes(label ? [shape, label] : [shape])
  };
}

function freeTextModel(el: ServerElement): ElementModel {
  const fontSize = el.fontSize ?? DEFAULT_FONT_SIZE;
  let w = el.width ?? 0;
  let h = el.height ?? 0;
  if (!w || !h) {
    const size = measureLines(String(el.text ?? '').split('\n'), fontSize, el.fontFamily);
    w = w || size.width;
    h = h || size.height;
  }
  const text: Text = { id: el.id, role: 'free', groups: el.groupIds ?? [], pad: textPad(fontSize, el.fontFamily), x: el.x, y: el.y, w, h };
  return { text, member: { id: el.id, x: el.x, y: el.y, w, h }, extent: text };
}

function elementModel(el: ServerElement, get: Lookup): ElementModel {
  // A part's line lies inside its body, which the checks already see. The
  // server lays the legend out under the drawing itself.
  if (annotationOf(el) !== undefined || decorationOf(el) !== undefined || legendOf(el) !== undefined) return { extent: null };
  if (el.type === 'frame') {
    const frame = { id: el.id, x: el.x, y: el.y, w: el.width ?? 0, h: el.height ?? 0 };
    return { frame, extent: frame };
  }
  if (el.type === 'text') {
    if (ownerOf(el, get)) return { extent: null };
    return freeTextModel(el);
  }
  if (SHAPE_TYPES.has(el.type)) return shapeModel(el, get);
  if (el.type === 'arrow') return arrowModel(el, get);
  if (LINEAR_TYPES.has(el.type)) {
    const P = absolutePoints(el);
    if (P.length === 0) return { extent: null };
    const member = { id: el.id, ...boxOfPoints(P) };
    return { member, extent: member };
  }
  return { extent: null };
}

function buildModel(models: ElementModel[], isRegion: (shape: Shape) => boolean, get: Lookup): SceneModel {
  const groupsOf = (id: string): string[] => get(id)?.groupIds ?? [];
  const model: SceneModel = { shapes: [], texts: [], arrows: [], fits: [], members: [], frame: null, isRegion, groupsOf };
  for (const m of models) {
    if (m.shape) model.shapes.push(m.shape);
    if (m.text) model.texts.push(m.text);
    if (m.arrow) model.arrows.push(m.arrow);
    if (m.fit) model.fits.push(m.fit);
    if (m.member) model.members.push(m.member);
    if (m.frame) model.frame = m.frame;
  }
  return model;
}

// ---- geometry ----

const shareGroup = (a: { groups: string[] }, b: { groups: string[] }): boolean =>
  a.groups.length > 0 && a.groups.some(g => b.groups.includes(g));

const overlapOf = (a: Box, b: Box): [number, number] => [
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
];

const meets = (a: Box, b: Box): boolean => {
  const [w, h] = overlapOf(a, b);
  return w >= 1 && h >= 1;
};

// A sweep runs over x. Boxes that spread further along y, such as a column,
// are turned to spread along x, which keeps each sweep short. Returns the
// items sorted for the sweep and the boxes it reads, turned or not.
function sweepOrder<T extends Box>(list: T[]): { items: T[]; boxes: Box[]; turn: (b: Box) => Box } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const t of list) {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  }
  if (maxY - minY <= maxX - minX) {
    const items = [...list].sort((a, b) => a.x - b.x);
    return { items, boxes: items, turn: b => b };
  }
  const turn = (b: Box): Box => ({ x: b.y, y: b.x, w: b.h, h: b.w });
  const items = [...list].sort((a, b) => a.y - b.y);
  return { items, boxes: items.map(turn), turn };
}

// Visits each pair whose boxes overlap.
function pairs<T extends Box>(list: T[], visit: (a: T, b: T) => void): void {
  const { items, boxes: s } = sweepOrder(list);
  for (let i = 0; i < s.length; i++) {
    const a = s[i]!;
    for (let j = i + 1; j < s.length && s[j]!.x < a.x + a.w; j++) {
      const b = s[j]!;
      if (b.y < a.y + a.h && a.y < b.y + b.h) visit(items[i]!, items[j]!);
    }
  }
}

// The items whose boxes touch a query box.
function spatialIndex<T extends Box>(list: T[]): (box: Box) => T[] {
  const { items, boxes: s, turn } = sweepOrder(list);
  const maxW = Math.max(0, ...s.map(t => t.w));
  return query => {
    const box = turn(query);
    const out: T[] = [];
    let lo = 0, hi = s.length;
    const x0 = box.x - maxW;
    while (lo < hi) { const m = (lo + hi) >> 1; if (s[m]!.x < x0) lo = m + 1; else hi = m; }
    for (let i = lo; i < s.length; i++) {
      const t = s[i]!;
      if (t.x > box.x + box.w) break;
      if (t.x + t.w >= box.x && t.y <= box.y + box.h && t.y + t.h >= box.y) out.push(items[i]!);
    }
    return out;
  };
}

const grow = (b: Box, d: number): Box => ({ x: b.x - d, y: b.y - d, w: b.w + 2 * d, h: b.h + 2 * d });

// A box meets an ellipse or a diamond: the point of the box nearest the
// centre lies inside the outline.
function boxMeetsOutline(r: Box, s: Shape): boolean {
  if (!meets(r, s)) return false;
  if (s.outline === 'rect') return true;
  const rx = s.w / 2, ry = s.h / 2, cx = s.x + rx, cy = s.y + ry;
  const gap = (v: number, lo: number, len: number): number => Math.max(0, lo - v, v - (lo + len));
  const dx = gap(cx, r.x, r.w) / rx, dy = gap(cy, r.y, r.h) / ry;
  return s.outline === 'ellipse' ? dx * dx + dy * dy < 1 : dx + dy < 1;
}

// Clockwise on screen; an ellipse as a 32-gon.
function polygonOf(s: Box, outline: Outline): Point[] {
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
  if (outline === 'diamond') return [[cx, s.y], [s.x + s.w, cy], [cx, s.y + s.h], [s.x, cy]];
  if (outline === 'rect') return [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]];
  const N = 32;
  return Array.from({ length: N }, (_, k) => [cx + (s.w / 2) * Math.cos((2 * Math.PI * k) / N), cy + (s.h / 2) * Math.sin((2 * Math.PI * k) / N)] as Point);
}

// Separating-axis test on the two outlines.
function outlinesMeet(a: Shape, b: Shape): boolean {
  if (a.outline === 'rect') return boxMeetsOutline(a, b);
  if (b.outline === 'rect') return boxMeetsOutline(b, a);
  const pa = polygonOf(a, a.outline), pb = polygonOf(b, b.outline);
  for (const poly of [pa, pb]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i]!, q = poly[(i + 1) % poly.length]!;
      const nx = q[1] - p[1], ny = p[0] - q[0];
      const project = (pts: Point[]): [number, number] => {
        let lo = Infinity, hi = -Infinity;
        for (const v of pts) { const d = v[0] * nx + v[1] * ny; if (d < lo) lo = d; if (d > hi) hi = d; }
        return [lo, hi];
      };
      const [aLo, aHi] = project(pa), [bLo, bHi] = project(pb);
      if (aHi < bLo || bHi < aLo) return false;
    }
  }
  return true;
}

// The part [t0, t1] of segment a->b inside an outline, or null.
function clipSegment(a: Point, b: Point, s: Box, outline: Outline): [number, number] | null {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  if (outline === 'ellipse') {
    const rx = s.w / 2, ry = s.h / 2;
    if (rx <= 0 || ry <= 0) return null;
    const cx = s.x + rx, cy = s.y + ry;
    const ox = (a[0] - cx) / rx, oy = (a[1] - cy) / ry, vx = dx / rx, vy = dy / ry;
    const A = vx * vx + vy * vy, B = 2 * (ox * vx + oy * vy), C = ox * ox + oy * oy - 1;
    if (A === 0) return C <= 0 ? [0, 1] : null;
    const D = B * B - 4 * A * C;
    if (D <= 0) return null;
    const r = Math.sqrt(D);
    const t0 = Math.max(0, (-B - r) / (2 * A)), t1 = Math.min(1, (-B + r) / (2 * A));
    return t1 > t0 ? [t0, t1] : null;
  }
  const poly = polygonOf(s, outline);
  let t0 = 0, t1 = 1;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!, q = poly[(i + 1) % poly.length]!;
    const nx = q[1] - p[1], ny = p[0] - q[0];
    const num = nx * (p[0] - a[0]) + ny * (p[1] - a[1]), den = nx * dx + ny * dy;
    if (den === 0) { if (num < 0) return null; continue; }
    const t = num / den;
    if (den < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 >= t1) return null;
  }
  return [t0, t1];
}

// Length of the path that runs inside an outline.
function lengthInside(line: Point[], s: Box, outline: Outline): number {
  let length = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i]!, b = line[i + 1]!;
    const r = clipSegment(a, b, s, outline);
    if (r) length += (r[1] - r[0]) * Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return length;
}

// Length of the path before it first enters a box and after it last leaves
// it, or null when the path misses the box.
function lengthsOutside(line: Point[], box: Box): [number, number] | null {
  let walked = 0;
  let enter: number | null = null;
  let leave = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i]!, b = line[i + 1]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const r = clipSegment(a, b, box, 'rect');
    if (r) {
      enter ??= walked + r[0] * length;
      leave = walked + r[1] * length;
    }
    walked += length;
  }
  return enter === null ? null : [enter, walked - leave];
}

function pointNear(p: Point, s: Box, outline: Outline, pad: number): boolean {
  const g = grow(s, pad);
  const rx = g.w / 2, ry = g.h / 2;
  if (outline === 'ellipse') return rx > 0 && ry > 0 && ((p[0] - g.x - rx) / rx) ** 2 + ((p[1] - g.y - ry) / ry) ** 2 <= 1;
  if (outline === 'diamond') return rx > 0 && ry > 0 && Math.abs(p[0] - g.x - rx) / rx + Math.abs(p[1] - g.y - ry) / ry <= 1;
  return p[0] >= g.x && p[0] <= g.x + g.w && p[1] >= g.y && p[1] <= g.y + g.h;
}

const glyphsOf = (t: Text): Box => ({ x: t.x, y: t.y + t.pad, w: t.w, h: Math.max(0, t.h - 2 * t.pad) });

// ---- checks ----

type Check = (model: SceneModel) => LayoutProblem[];

const sorted = (a: string, b: string): [string, string] => (a <= b ? [a, b] : [b, a]);

const overlaps: Check = ({ shapes }) => {
  const out: LayoutProblem[] = [];
  pairs(shapes, (a, b) => {
    if (shareGroup(a, b) || !meets(a, b)) return;
    if (containsBox(a, b) || containsBox(b, a)) return;
    if (!outlinesMeet(a, b)) return;
    out.push({ kind: 'overlap', ids: sorted(a.id, b.id) });
  });
  return out;
};

// The tab grows the box or breaks a Latin word between two letters.
const labelOverflows: Check = ({ fits }) =>
  fits.filter(f => f.grew > 0.5 || f.midword).map(f => ({ kind: 'label_overflow', id: f.id }));

// Excalidraw clips a frame's members at its border.
const outsideFrame: Check = ({ frame, members }) => {
  if (!frame) return [];
  return members
    .filter(m => Math.max(frame.x - m.x, frame.y - m.y, m.x + m.w - (frame.x + frame.w), m.y + m.h - (frame.y + frame.h)) >= 1)
    .map(m => ({ kind: 'outside_frame', id: m.id, frameId: frame.id }));
};

type Placed = Box & ({ shape: Shape; text?: undefined } | { shape?: undefined; text: Text });

// Arrow labels are left to the arrow checks.
const textOverlaps: Check = ({ shapes, texts }) => {
  const out: LayoutProblem[] = [];
  const placed: Placed[] = [
    ...shapes.map(shape => ({ x: shape.x, y: shape.y, w: shape.w, h: shape.h, shape })),
    ...texts.filter(t => t.role !== 'arrow').map(text => ({ x: text.x, y: text.y, w: text.w, h: text.h, text }))
  ];
  pairs(placed, (a, b) => {
    if (a.shape && b.shape) return;
    if (shareGroup(a.shape ?? a.text!, b.shape ?? b.text!) || !meets(a, b)) return;
    if (a.text && b.text) {
      const [textId, otherId] = a.text.role === b.text.role ? sorted(a.text.id, b.text.id)
        : a.text.role === 'free' ? [a.text.id, b.text.id] : [b.text.id, a.text.id];
      out.push({ kind: 'text_overlap', textId, otherId });
      return;
    }
    const t = (a.text ?? b.text)!;
    const s = (a.shape ?? b.shape)!;
    // A label against any box is the overlap check's job.
    if (t.role === 'box') return;
    if (containsBox(s, t) || !boxMeetsOutline(t, s)) return;
    out.push({ kind: 'text_overlap', textId: t.id, otherId: s.id });
  });
  return out;
};

const unboundEnds = (a: Arrow): Point[] => [
  ...(a.startBound ? [] : [a.points[0]!]),
  ...(a.endBound ? [] : [a.points[a.points.length - 1]!])
];

// The end shapes of an arrow, plus the shapes the rules treat as its ends: a
// shape within 12 px of an unbound end, and shapes grouped with an end.
function endShapes(a: Arrow, near: (box: Box) => Shape[], model: SceneModel, withGroupMates: boolean): Set<string> {
  const ends = new Set(a.ends);
  const candidates = near(grow(boxOfPoints(a.points), 14));
  for (const p of unboundEnds(a)) for (const s of candidates) if (pointNear(p, s, s.outline, 12)) ends.add(s.id);
  if (withGroupMates) {
    const groups = new Set(a.groups);
    for (const id of ends) for (const g of model.groupsOf(id)) groups.add(g);
    for (const s of candidates) if (s.groups.some(g => groups.has(g))) ends.add(s.id);
  }
  return ends;
}

const arrowsThroughShapes: Check = model => {
  const near = spatialIndex(model.shapes);
  const out: LayoutProblem[] = [];
  for (const a of model.arrows) {
    if (!a.line) continue;
    const ends = endShapes(a, near, model, true);
    for (const s of near(grow(boxOfPoints(a.line), 1))) {
      if (ends.has(s.id) || lengthInside(a.line, s, s.outline) <= 0) continue;
      // Crossing the border of a boundary is a line crossing, not a problem.
      if (!model.isRegion(s)) out.push({ kind: 'arrow_through_shape', arrowId: a.id, shapeId: s.id });
    }
  }
  return out;
};

const arrowsThroughText: Check = model => {
  const near = spatialIndex(model.texts);
  const nearShapes = spatialIndex(model.shapes);
  const out: LayoutProblem[] = [];
  for (const a of model.arrows) {
    if (!a.line) continue;
    const ends = endShapes(a, nearShapes, model, true);
    const endGroups = new Set(a.groups);
    for (const id of ends) for (const g of model.groupsOf(id)) endGroups.add(g);
    const points = unboundEnds(a);
    for (const t of near(grow(boxOfPoints(a.line), 1))) {
      // Excalidraw cuts the line under its own label.
      if (t.role === 'arrow' && t.id === a.id) continue;
      if (t.role === 'box' && ends.has(t.id)) continue;
      if (t.groups.some(g => endGroups.has(g))) continue;
      // An arrow that points at a text.
      if (points.some(p => pointNear(p, t, 'rect', 12))) continue;
      if (lengthInside(a.line, glyphsOf(t), 'rect') > 0) out.push({ kind: 'arrow_through_text', arrowId: a.id, textId: t.id });
    }
  }
  return out;
};

const arrowLabelOverlaps: Check = model => {
  const nearShapes = spatialIndex(model.shapes);
  const nearTexts = spatialIndex(model.texts);
  const out: LayoutProblem[] = [];
  for (const a of model.arrows) {
    if (!a.label || !a.line) continue;
    const L = glyphsOf(a.label);
    const ends = endShapes(a, nearShapes, model, false);
    for (const s of nearShapes(L)) {
      if (s.groups.some(g => a.groups.includes(g))) continue;
      if (!boxMeetsOutline(L, s)) continue;
      // A label inside a boundary the arrow runs in is fine.
      if (!ends.has(s.id) && containsBox(s, L)) continue;
      out.push({ kind: 'arrow_label_overlap', arrowId: a.id, otherId: s.id });
    }
    for (const t of nearTexts(L)) {
      if (t.role === 'arrow' && t.id === a.id) continue;
      if (t.groups.some(g => a.groups.includes(g))) continue;
      if (!meets(L, glyphsOf(t))) continue;
      const [arrowId, otherId] = t.role === 'arrow' ? sorted(a.id, t.id) : [a.id, t.id];
      out.push({ kind: 'arrow_label_overlap', arrowId, otherId });
    }
  }
  return out;
};

// The tab clears the label's text box and 5 px around it from the line
// (BOUND_TEXT_PADDING, @excalidraw/excalidraw 0.18.1
// dist/dev/chunk-4FTI6OG3.js:8827).
const LABEL_MASK_PAD = 5;

// Line that must show on each side of an arrow label. Excalidraw 0.18.1 draws
// an `arrow` head as two 25 px strokes at 20 degrees to the line
// (getArrowheadSize and getArrowheadAngle, chunk-4FTI6OG3.js:10294-10318), so
// the head covers 25 cos 20 = 23.5 px of the line, and it never lets the head
// take more than half of its segment (getArrowheadPoints, :10355). The end
// side shows the head and half a head of shaft; the start side, which can
// carry a head too, needs the same. About 35 px. A whole head of shaft
// (47 px) reported arrows that read well in a tab: the cell formula's 224 px
// arrow under a 136 px label.
const MIN_VISIBLE_LINE = 1.5 * 25 * Math.cos((20 * Math.PI) / 180);

const arrowLabelsHidingLines: Check = ({ arrows }) =>
  arrows
    .filter(a => {
      if (!a.label || !a.line) return false;
      const outside = lengthsOutside(a.line, grow(a.label, LABEL_MASK_PAD));
      return !!outside && Math.min(...outside) < MIN_VISIBLE_LINE;
    })
    .map(a => ({ kind: 'arrow_label_hides_line', arrowId: a.id }));

const uncheckedArrows: Check = ({ arrows }) =>
  arrows.filter(a => !a.line).map(a => ({ kind: 'arrow_unchecked', arrowId: a.id }));

const CHECKS: Check[] = [
  overlaps,
  labelOverflows,
  outsideFrame,
  textOverlaps,
  arrowLabelOverlaps,
  arrowLabelsHidingLines,
  arrowsThroughShapes,
  arrowsThroughText,
  uncheckedArrows
];

const KIND_ORDER: LayoutProblem['kind'][] = [
  'change_badge_overlap', 'risk_badge_overlap', 'overlap', 'label_overflow', 'outside_frame', 'text_overlap',
  'arrow_label_overlap', 'arrow_label_hides_line', 'arrow_through_shape', 'arrow_through_text', 'arrow_unchecked'
];

export function layoutProblemIds(p: LayoutProblem): string[] {
  switch (p.kind) {
    case 'overlap': return p.ids;
    case 'change_badge_overlap':
    case 'risk_badge_overlap':
    case 'label_overflow': return [p.id];
    case 'outside_frame': return [p.id, p.frameId];
    case 'text_overlap': return [p.textId, p.otherId];
    case 'arrow_label_overlap': return [p.arrowId, p.otherId];
    case 'arrow_label_hides_line': return [p.arrowId];
    case 'arrow_through_shape': return [p.arrowId, p.shapeId];
    case 'arrow_through_text': return [p.arrowId, p.textId];
    case 'arrow_unchecked': return [p.arrowId];
  }
}

const keyOf = (p: LayoutProblem): string => `${p.kind}\u0000${layoutProblemIds(p).join('\u0000')}`;

// Deduplicated, in a stable order. An arrow through a box also crosses that
// box's label; only the box is reported.
function finish(problems: LayoutProblem[]): LayoutProblem[] {
  const unique = new Map<string, LayoutProblem>();
  for (const p of problems) unique.set(keyOf(p), p);
  const throughShape = new Set([...unique.values()].filter(p => p.kind === 'arrow_through_shape').map(p => `${p.arrowId}\u0000${p.shapeId}`));
  return [...unique.entries()]
    .filter(([, p]) => !(p.kind === 'arrow_through_text' && throughShape.has(`${p.arrowId}\u0000${p.textId}`)))
    .sort(([ka, a], [kb, b]) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || (ka < kb ? -1 : ka > kb ? 1 : 0))
    .map(([, p]) => p);
}

function runChecks(model: SceneModel): LayoutProblem[] {
  return CHECKS.flatMap(check => check(model));
}

export function badgeProblems(plan: ReturnType<typeof planAnnotations>, written?: ReadonlySet<string>): LayoutProblem[] {
  const involved = (id: string) => !written || written.has(id) || [...plan.blockers.get(id) ?? []].some(other => written.has(other));
  return [
    ...plan.problems.filter(involved).map(id => ({ kind: 'change_badge_overlap' as const, id })),
    ...plan.riskProblems.filter(involved).map(id => ({ kind: 'risk_badge_overlap' as const, id }))
  ];
}

// Every problem in the given elements, drawing by drawing.
export function findLayoutProblems(elements: ServerElement[]): LayoutProblem[] {
  const byId = new Map(elements.map(el => [el.id, el]));
  const get: Lookup = id => byId.get(id);
  const drawings = new Map<string, ElementModel[]>();
  for (const el of elements) {
    if (!isLive(el)) continue;
    const key = drawingOf(el);
    const list = drawings.get(key) ?? [];
    list.push(elementModel(el, get));
    drawings.set(key, list);
  }
  const problems = badgeProblems(planAnnotations(elements));
  for (const models of drawings.values()) {
    const regions = findRegions(models.flatMap(m => (m.shape ? [m.shape] : [])));
    problems.push(...runChecks(buildModel(models, shape => regions.has(shape.id), get)));
  }
  return finish(problems);
}

// ---- problems of one write ----

const touches = (a: Box, b: Box): boolean =>
  a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;

// Whether an element's model can touch the query box, from a few stored
// fields, so a far element is skipped without laying its text out. Runs for
// every member of the drawing, so it reads as little as it can. A label only
// grows a box downward, to fit its tallest layout; text without a measured
// size only runs right and down; a curve stays within a sixth of its span
// around its points; an arrow label spreads at most half its wrap width
// sideways and half its tallest layout up or down.
function mayReach(el: ServerElement, q: Box, get: Lookup): boolean {
  const right = q.x + q.w, bottom = q.y + q.h;
  const type = el.type;
  if (type === 'arrow' || type === 'line' || type === 'freedraw') {
    const points: unknown[] = Array.isArray(el.points) ? el.points : [];
    if (points.length === 0) return false;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      const px = Array.isArray(p) ? p[0] as number : (p as { x: number }).x;
      const py = Array.isArray(p) ? p[1] as number : (p as { y: number }).y;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    let dx = 0, dy = 0;
    if (el.roundness && points.length > 2) { dx = (maxX - minX) / 6; dy = (maxY - minY) / 6; }
    const label = type === 'arrow' ? labelOf(el, get) : undefined;
    if (label) {
      dx += Math.max(0.7 * (maxX - minX), 11 * label.fontSize) / 2;
      dy += labelHeightBound(label) / 2;
    }
    return el.x + minX - dx <= right && el.x + maxX + dx >= q.x && el.y + minY - dy <= bottom && el.y + maxY + dy >= q.y;
  }
  const x = el.x, y = el.y;
  if (x > right || y > bottom) return false;
  if (type === 'text') return !(el.width && el.height) || (x + el.width >= q.x && y + el.height >= q.y);
  if (!SHAPE_TYPES.has(type) || x + (el.width ?? 0) < q.x) return false;
  if (y + (el.height ?? 0) >= q.y) return true;
  const label = labelOf(el, get);
  return !!label && y + grownContainerHeight(type, labelHeightBound(label)) >= q.y;
}

// Every rule that relates two elements needs them within 14 px: the 12 px end
// rule and the 1 px tolerance of the others.
const NEAR = 14;

function problemsNear(frameId: string, drawing: ServerElement[], written: ServerElement[], get: Lookup): LayoutProblem[] {
  const models = new Map<ServerElement, ElementModel>();
  const modelOf = (el: ServerElement): ElementModel => {
    let m = models.get(el);
    if (!m) { m = elementModel(el, get); models.set(el, m); }
    return m;
  };
  const selected = new Set<ServerElement>(written);
  const pickNear = (q: Box | null, shapesOnly: boolean): void => {
    if (!q) return;
    for (const el of drawing) {
      if (!mayReach(el, q, get) || selected.has(el) || el.isDeleted) continue;
      if (shapesOnly && !SHAPE_TYPES.has(el.type)) continue;
      const extent = modelOf(el).extent;
      if (extent && touches(extent, q)) selected.add(el);
    }
  };
  const frame = get(frameId);
  // A written frame relates to every member, wherever the member is.
  if (written.some(el => el.type === 'frame')) for (const el of drawing) { if (!el.isDeleted) selected.add(el); }
  else {
    const query = unionBoxes(written.flatMap(el => { const e = modelOf(el).extent; return e ? [e] : []; }));
    pickNear(query && grow(query, NEAR), false);
    // An untouched arrow's inferred end shapes decide which shapes it may cross.
    const isWritten = new Set(written);
    const ends = [...selected].flatMap(el => {
      const arrow = isWritten.has(el) ? undefined : modelOf(el).arrow;
      return arrow ? unboundEnds(arrow).map(([x, y]) => ({ x: x - 12.5, y: y - 12.5, w: 25, h: 25 })) : [];
    });
    pickNear(unionBoxes(ends), true);
  }
  if (isLive(frame) && frame.type === 'frame') selected.add(frame);

  const regions = new Map<Shape, boolean>();
  const isRegion = (o: Shape): boolean => {
    let region = regions.get(o);
    if (region === undefined) {
      region = drawing.some(el => SHAPE_TYPES.has(el.type) && !el.isDeleted && !annotationOf(el) && !legendOf(el) &&
        el.x >= o.x - 0.5 && el.x + (el.width ?? 0) <= o.x + o.w + 0.5 &&
        el.y >= o.y - 0.5 && el.y + (el.height ?? 0) <= o.y + o.h + 0.5 &&
        holds(o, modelOf(el).shape!));
      regions.set(o, region);
    }
    return region;
  };
  return runChecks(buildModel([...selected].map(modelOf), isRegion, get));
}

const involves = (p: LayoutProblem, ids: Set<string>): boolean => layoutProblemIds(p).some(id => ids.has(id));

// Problems that involve an element the write created or changed. Problems
// among untouched elements are not repeated: the user's placement wins. A
// written label counts as its container or arrow.
//
// Runs after the write is stored and sent to the tabs, so it never fails the
// write. REST and a browser sync store fields unchecked; a drawing with an
// element the check cannot read reports no problems.
export function layoutProblemsFor(writtenIds: Iterable<string>, store: Map<string, ServerElement>): LayoutProblem[] {
  try {
    return problemsOfWrite(writtenIds, store);
  } catch (error) {
    logger.warn('Layout check skipped: an element in the drawing cannot be read', { error: (error as Error).message });
    return [];
  }
}

function problemsOfWrite(writtenIds: Iterable<string>, store: Map<string, ServerElement>): LayoutProblem[] {
  const get: Lookup = id => store.get(id);
  const written = new Map<string, ServerElement>();
  const byDrawing = new Map<string, ServerElement[]>();
  for (const id of writtenIds) {
    const el = store.get(id);
    if (!isLive(el)) continue;
    const owner = ownerOf(el, get) ?? el;
    if (written.has(owner.id)) continue;
    written.set(owner.id, owner);
    const key = drawingOf(owner);
    const list = byDrawing.get(key);
    if (list) list.push(owner); else byDrawing.set(key, [owner]);
  }
  if (written.size === 0) return [];
  // The members of each drawing, in one pass that reads one field of most
  // elements. A frame is not a member of its own drawing here.
  const members = new Map<string, ServerElement[]>([...byDrawing.keys()].map(key => [key, []]));
  const unframed = members.get('');
  store.forEach(el => {
    const frameId = el.frameId;
    if (frameId) members.get(frameId)?.push(el);
    else if (unframed && el.type !== 'frame') unframed.push(el);
  });
  const problems: LayoutProblem[] = [];
  const ids = new Set(written.keys());
  const badgeTargets = new Set(ids);
  for (const el of written.values()) {
    const target = annotationOf(el);
    if (target !== undefined) badgeTargets.add(target);
  }
  for (const [key, drawing] of members) {
    problems.push(...problemsNear(key, drawing, byDrawing.get(key)!, get).filter(p => involves(p, ids)));
    const frame = store.get(key);
    if (frame) drawing.push(frame);
    problems.push(...badgeProblems(planAnnotations(drawing), badgeTargets));
  }
  return finish(problems);
}

// ---- agent text ----

function describeProblem(p: LayoutProblem): string {
  switch (p.kind) {
    case 'overlap': return `- ${p.ids[0]} and ${p.ids[1]} overlap`;
    case 'change_badge_overlap': return `- cannot place a change badge unambiguously on ${p.id}: check the full operation name on line 1 and leave room above it`;
    case 'risk_badge_overlap': return `- the RISK badge and its reason need more room on ${p.id}: leave space beside or above the target or shorten the reason`;
    case 'label_overflow': return `- the label of ${p.id} does not fit its box: the canvas grows the box or breaks a word mid-word`;
    case 'outside_frame': return `- ${p.id} sticks out of frame ${p.frameId}; the canvas cuts it off at the frame border`;
    case 'text_overlap': return `- the text of ${p.textId} overlaps ${p.otherId}`;
    case 'arrow_label_overlap': return `- the label of arrow ${p.arrowId} overlaps ${p.otherId}`;
    case 'arrow_label_hides_line': return `- the label of arrow ${p.arrowId} hides most of its line, so the arrow barely shows: move the boxes it joins apart to lengthen it, or shorten the label`;
    case 'arrow_through_shape': return `- arrow ${p.arrowId} passes through ${p.shapeId}`;
    case 'arrow_through_text': return `- arrow ${p.arrowId} crosses the text of ${p.textId}`;
    case 'arrow_unchecked': return `- arrow ${p.arrowId} was not checked: the canvas reroutes an unbound elbow arrow, so its path is unknown here`;
  }
}

export function describeLayoutProblems(problems: LayoutProblem[]): string {
  if (problems.length === 0) return '';
  return [
    `Layout problems (${problems.length}). Fix them, then check the canvas, before you show the drawing:`,
    ...problems.map(describeProblem)
  ].join('\n') + '\n\n';
}
