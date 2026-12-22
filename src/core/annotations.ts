import { CHANGE_KINDS, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE, FRAME_MARGIN, type Change, type ChangeKind, type ServerElement } from '../types.js';
import { absolutePoints, isCurved, labelAnchor, pathSegments, type Point } from './arrow-path.js';
import { containsBox, findRegions } from './regions.js';
import { type Box, layoutBoxLabel, lineHeightOf, measureLines, wrapText } from './text-layout.js';

interface Element {
  id: string;
  type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  frameId?: string | null;
  customData?: Record<string, any> | null;
  label?: ServerElement['label'];
  text?: string;
  originalText?: string;
  fontSize?: number;
  fontFamily?: number | string;
  lineHeight?: number;
  containerId?: string | null;
  isDeleted?: boolean;
  locked?: boolean;
  points?: readonly (readonly [number, number])[];
  startArrowhead?: string | null;
  endArrowhead?: string | null;
  roundness?: { type: number } | null;
  strokeColor?: string;
  backgroundColor?: string;
}
export function annotationOf(el: Pick<Element, 'customData'>): string | undefined {
  const owner = el.customData?.archdraw?.annotationOf;
  return typeof owner === 'string' ? owner : undefined;
}

export function isAnnotationId(id: string): boolean {
  return /~change~\d+~*(?:~text)?$|~risk~0~*(?:~(?:text|summary))?$/.test(id);
}

export function isHorizontal(points: readonly (readonly [number, number])[]): boolean {
  return points.length >= 2 && points.every(p => Math.abs(p[1] - points[0]![1]) < 0.001);
}

const colors: Record<Target['kind'], [string, string]> = {
  RISK: ['#e67700', '#fff3bf'],
  NEW: ['#2f9e44', '#d3f9d8'],
  CHANGED: ['#1971c2', '#d0ebff'],
  REMOVED: ['#e03131', '#ffe3e3']
};

export function operationIndex(first: string, name: string): number {
  if (!name) return -1;
  let at = -1;
  for (const part of first.matchAll(/[^·]+/g)) {
    const operation = part[0].trim().replace(/^\d+\.(?:\s+|$)/, '');
    if (operation !== name) continue;
    if (at >= 0) return -1;
    at = part.index + part[0].lastIndexOf(name);
  }
  return at;
}

function operationLine(first: string, lines: string[], name: string) {
  const at = operationIndex(first, name);
  if (at < 0) return;
  let start = 0;
  for (const line of lines) {
    if (!first.startsWith(line, start)) return;
    const offset = at - start;
    if (offset < line.length) return line.startsWith(name, offset) ? { line, offset } : undefined;
    // Both wrappers trim spaces at a soft break.
    start += line.length;
    while (/\s/.test(first[start] ?? '')) start++;
  }
}

type Target = { el: Element; x: number; bottom: number } & (
  | { kind: ChangeKind; slot: number }
  | { kind: 'RISK'; summary: string }
);
interface Obstacle extends Box { id: string; region?: boolean; badge?: boolean }
interface Line { id: string; points: Point[] }

function arrowhead(el: Element, tip: Point, next: Point, kind: string | null | undefined): Obstacle[] {
  if (!kind) return [];
  const dx = next[0] - tip[0], dy = next[1] - tip[1];
  const length = Math.hypot(dx, dy);
  if (!length) return [];
  const size = Math.min(length / 2, kind === 'arrow' ? 25 : 15);
  const angle = (kind === 'arrow' ? 20 : kind === 'bar' ? 90 : 25) * Math.PI / 180;
  const wing = size * Math.sin(angle) / length;
  const back = size * Math.cos(angle) / length;
  const x = tip[0] + dx * back, y = tip[1] + dy * back;
  const halfWidth = Math.abs(dy * wing), halfHeight = Math.abs(dx * wing);
  const left = Math.min(tip[0], x - halfWidth), top = Math.min(tip[1], y - halfHeight);
  return [{ id: el.id, x: left - 1, y: top - 1,
    w: Math.max(tip[0], x + halfWidth) - left + 2, h: Math.max(tip[1], y + halfHeight) - top + 2 }];
}

function lineObstacles(lines: Line[], left: number, right: number): Obstacle[] {
  const spans: Obstacle[] = [];
  for (const { id, points } of lines) {
    for (let i = 1; i < points.length; i++) {
      const [x1, y1] = points[i - 1]!, [x2, y2] = points[i]!;
      if (Math.max(x1, x2) < left || Math.min(x1, x2) > right) continue;
      const yAt = (x: number) => y1 + (y2 - y1) * Math.max(0, Math.min(1, (x - x1) / (x2 - x1)));
      const a = x1 === x2 ? y1 : yAt(left);
      const b = x1 === x2 ? y2 : yAt(right);
      spans.push({ id, x: left, w: right - left, y: Math.min(a, b) - 1, h: Math.abs(b - a) + 2 });
    }
  }
  return spans;
}
function intersects(a: Box, b: Box) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
const badgeWidth = (kind: Target['kind']) => kind === 'NEW' || kind === 'RISK' ? 72 : 92;

// Above the badge, a box's sentence ends where the box ends, or starts where
// the box starts when it is the wider one. An arrow's is centred on the badge.
function summarySlots(badge: Box, w: number, h: number, frame: Box | undefined, boxX: number | undefined): Box[] {
  const gap = 8;
  const y = badge.y + (badge.h - h) / 2;
  let x = boxX === undefined ? badge.x + (badge.w - w) / 2 : Math.max(boxX, badge.x + badge.w - w);
  if (frame) {
    const margin = Math.max(0, Math.min(FRAME_MARGIN, (frame.w - w) / 2));
    x = Math.max(frame.x + margin, Math.min(x, frame.x + frame.w - margin - w));
  }
  return [
    { x: badge.x + badge.w + gap, y, w, h },
    { x, y: badge.y - gap - h, w, h },
    { x: badge.x - gap - w, y, w, h }
  ];
}

function arrowLabel(el: Element, bound: Element | undefined) {
  const path = absolutePoints(el);
  if (path.length < 2) return;
  const [x, y] = labelAnchor(path, isCurved(el, path));
  const source = bound?.originalText ?? bound?.text ?? el.label?.text ?? '';
  const size = bound?.fontSize ?? el.label?.fontSize ?? 14;
  const family = bound?.fontFamily ?? el.label?.fontFamily;
  const xs = path.map(([px]) => px);
  const width = Math.max(...xs) - Math.min(...xs);
  const lines = bound?.text?.split('\n') ?? wrapText(source, size, family, Math.max(.7 * width, 11 * size)).lines;
  const lineHeight = size * (bound?.lineHeight ?? lineHeightOf(family));
  const h = source ? bound?.height ?? lineHeight * lines.length : 0;
  const w = bound?.width ?? measureLines(lines, size, family).width;
  const top = y - h / 2;
  return { x, y, source, lines, top, path, size, family, box: { id: el.id, x: x - w/2, y: top, w, h } };
}

function same(el: Element | undefined, want: ServerElement) {
  return el?.locked && el.type === want.type && annotationOf(el) === annotationOf(want) &&
    Math.abs(el.x - want.x) < 0.25 && Math.abs(el.y - want.y) < 0.25 &&
    (el.frameId ?? null) === want.frameId && el.strokeColor === want.strokeColor &&
    (el.type === 'text' ? el.text === want.text && el.fontSize === want.fontSize :
      el.backgroundColor === want.backgroundColor && el.width === want.width && el.height === want.height);
}

type MeasureText = (text: string, fontSize: number, fontFamily: number) => { width: number; height: number };

export function planAnnotations(input: Iterable<Element>, measureNewText?: MeasureText) {
  const elements: ServerElement[] = [];
  const problems = new Set<string>();
  const riskProblems = new Set<string>();
  const blockers = new Map<string, Set<string>>();
  const occupied = new Set<string>();
  const current = new Map<string, Element>();
  const drawings = new Map<string, Element[]>();
  const frames = new Map<string, Element>();
  const labels = new Map<string, Element>();
  const live: Element[] = [];
  for (const el of input) {
    if (isAnnotationId(el.id) && annotationOf(el) === undefined) occupied.add(el.id);
    if (el.isDeleted) continue;
    if (annotationOf(el) !== undefined) current.set(el.id, el);
    else if (el.type === 'frame') frames.set(el.id, el);
    else if (el.type === 'text' && el.containerId) labels.set(el.containerId, el);
    else {
      live.push(el);
      if (el.customData?.archdraw?.change || el.customData?.archdraw?.risk) drawings.set(el.frameId ?? '', []);
    }
  }
  const put = (next: ServerElement) => {
    if (!same(current.get(next.id), next)) elements.push(next);
    current.delete(next.id);
  };
  if (drawings.size) for (const el of live) drawings.get(el.frameId ?? '')?.push(el);
  for (const [key, scene] of drawings) {
    const frame = frames.get(key);
    const bounds = frame && { x: frame.x, y: frame.y, w: frame.width ?? 0, h: frame.height ?? 0 };
    const obstacles: Obstacle[] = [];
    const shapes: Obstacle[] = [];
    const paths: Line[] = [];
    const targets: Target[] = [];
    for (const el of scene) {
      if (el.customData?.archdraw?.legendOf || el.customData?.archdraw?.decorationOf) continue;
      const change: Change | undefined = el.customData?.archdraw?.change;
      const risk = el.customData?.archdraw?.risk;
      const summary = typeof risk === 'string' && risk.trim();
      if (el.type === 'line') {
        const path = absolutePoints(el);
        paths.push({ id: el.id, points: pathSegments(path, isCurved(el, path)) });
        continue;
      }
      if (el.type === 'text') {
        const size = el.width && el.height ? el : measureLines((el.text ?? '').split('\n'), el.fontSize ?? DEFAULT_FONT_SIZE, el.fontFamily);
        obstacles.push({ id: el.id, x: el.x, y: el.y, w: size.width!, h: size.height! });
        continue;
      }
      if (el.type !== 'arrow') {
        shapes.push({ id: el.id, x: el.x, y: el.y, w: el.width ?? 0, h: el.height ?? 0 });
        if (summary) {
          targets.push({ el, kind: 'RISK', summary, x: el.x + (el.width ?? 0) - badgeWidth('RISK')/2, bottom: el.y });
        }
        if (typeof change === 'string' && CHANGE_KINDS.includes(change)) {
          targets.push({ el, kind: change, x: el.x + badgeWidth(change)/2, bottom: el.y, slot: 0 });
        }
        continue;
      }
      const layout = arrowLabel(el, labels.get(el.id));
      if (!layout) {
        if (change) problems.add(el.id);
        if (summary) {
          targets.push({ el, kind: 'RISK', summary, x: el.x, bottom: el.y - 6 });
          riskProblems.add(el.id);
        }
        continue;
      }
      const { x, y, top, path, source, lines, size, family, box } = layout;
      paths.push({ id: el.id, points: pathSegments(path, isCurved(el, path)) });
      obstacles.push(...arrowhead(el, path[0]!, path[1]!, el.startArrowhead),
        ...arrowhead(el, path.at(-1)!, path.at(-2)!, el.endArrowhead === undefined ? 'arrow' : el.endArrowhead));
      if (source) obstacles.push(box);
      if (summary) {
        const half = badgeWidth('RISK')/2;
        targets.push({ el, kind: 'RISK', summary, x: x + Math.max(isHorizontal(path) ? 0 : half + 8, box.w/2 - half), bottom: top - 6 });
      }
      if (!change) continue;
      if (typeof change === 'string' && CHANGE_KINDS.includes(change) && !source.trim()) {
        targets.push({ el, kind: change, x, bottom: y - 6, slot: 0 });
        if (!isHorizontal(path)) problems.add(el.id);
        continue;
      }
      if (!Array.isArray(change)) { problems.add(el.id); continue; }
      const first = source.split(/\r?\n/)[0]!;
      const widthOf = (text: string) => measureLines([text], size, family).width;
      for (const [slot, item] of change.entries()) {
        if (typeof item?.name !== 'string' || !CHANGE_KINDS.includes(item.kind)) continue;
        const { name, kind } = item;
        const position = operationLine(first, lines, name);
        if (!position) { problems.add(el.id); continue; }
        const { line, offset } = position;
        const center = x - widthOf(line) / 2 + widthOf(line.slice(0, offset)) + widthOf(name) / 2;
        targets.push({ el, kind, x: center, bottom: top - 6, slot });
      }
    }
    const regions = findRegions(shapes);
    for (const shape of shapes) if (regions.has(shape.id)) shape.region = true;
    if (regions.size) for (const el of scene) {
      if (!regions.has(el.id)) continue;
      const label = labels.get(el.id);
      if (label?.width && label.height) {
        obstacles.push({ id: el.id, x: label.x, y: label.y, w: label.width, h: label.height });
      } else if (el.label?.text) {
        const { text, fontSize = DEFAULT_FONT_SIZE, fontFamily } = el.label;
        const container = { ...el, width: el.width ?? 0, height: el.height ?? 0 };
        obstacles.push({ id: el.id, ...layoutBoxLabel(container, text, fontSize, fontFamily).box });
      }
    }
    obstacles.push(...shapes);
    const across = (pos: Box, lines = paths) => {
      const nearby = obstacles.filter(b => b.x < pos.x + pos.w && b.x + b.w > pos.x);
      nearby.push(...lineObstacles(lines, pos.x, pos.x + pos.w));
      return nearby;
    };
    // A badge cannot step over an arrow that goes on above it: it would climb
    // the arrow onto the box it comes from. It covers its arrow instead.
    const linesToClear = (id: string, pos: Box) => {
      const own = lineObstacles(paths.filter(line => line.id === id), pos.x, pos.x + pos.w);
      return own.some(b => intersects(pos, b) && b.y < pos.y) ? paths.filter(line => line.id !== id) : paths;
    };
    const blocks = (pos: Box, b: Obstacle) => intersects(pos, b) && !(b.region && containsBox(b, pos));
    const record = (id: string, encountered: Set<string>) => {
      for (const previous of blockers.get(id) ?? []) encountered.add(previous);
      blockers.set(id, encountered);
    };
    const summaries: { badge: Obstacle; id: string; summary: string; boxX: number | undefined; encountered: Set<string> }[] = [];
    const locked = (owner: string) => ({ frameId: key || null, locked: true, opacity: 100, roughness: 0,
      customData: { archdraw: { annotationOf: owner } } });
    const order = (t: Target) => t.kind === 'RISK' ? 2 : Number(t.el.type === 'arrow');
    targets.sort((a,b) => order(a) - order(b));
    for (const target of targets) {
      const { el, kind, x, bottom } = target;
      const w = badgeWidth(kind);
      const pos: Obstacle = { id: el.id, x: x - w/2, y: bottom - 30, w, h: 30, badge: true };
      if (kind === 'RISK' && bounds) {
        pos.x = Math.max(bounds.x, Math.min(pos.x, bounds.x + bounds.w - w));
        pos.y = Math.max(bounds.y, Math.min(pos.y, bounds.y + bounds.h - pos.h));
      }
      const nearby = across(pos, linesToClear(el.id, pos));
      const blocked = () => nearby.filter(b => blocks(pos, b));
      const encountered = new Set<string>();
      for (let n = 0; n < 5; n++) {
        const hits = blocked();
        if (!hits.length) break;
        for (const hit of hits) {
          encountered.add(hit.id);
          if (kind !== 'RISK' && hit.badge && hit.id === el.id && Math.abs(hit.x + hit.w/2 - x) < Math.max(hit.w, w)/2) problems.add(el.id);
        }
        const y = Math.min(...hits.map(b => b.y)) - 34;
        if (bottom - 30 - y > 120 || (frame && y < frame.y)) break;
        pos.y = y;
      }
      const remaining = blocked();
      if (remaining.length || bounds && !containsBox(bounds, pos)) {
        (kind === 'RISK' ? riskProblems : problems).add(el.id);
        if (frame) encountered.add(frame.id);
        for (const hit of remaining) encountered.add(hit.id);
        record(el.id, encountered);
      }
      obstacles.push(pos);
      let id = el.id + (kind === 'RISK' ? '~risk~0' : '~change~' + target.slot);
      while (occupied.has(id) || occupied.has(id + '~text') || kind === 'RISK' && occupied.has(id + '~summary')) id += '~';
      const base = locked(el.id);
      const [strokeColor, backgroundColor] = colors[kind];
      put({ ...base, id, type: 'rectangle', x: pos.x, y: pos.y, width: w, height: 30, strokeColor, backgroundColor,
        fillStyle: 'solid', strokeStyle: 'solid', strokeWidth: 1 });
      const size = measureLines([kind], 14, DEFAULT_FONT_FAMILY);
      put({ ...base, id: id + '~text', type: 'text', text: kind, originalText: kind,
        x: pos.x + (w - size.width)/2, y: pos.y + 15 - size.height/2, ...size,
        fontFamily: DEFAULT_FONT_FAMILY, fontSize: 14, strokeColor: '#1e1e1e' });
      if (kind === 'RISK') summaries.push({ badge: pos, id: id + '~summary', summary: target.summary,
        boxX: el.type === 'arrow' ? undefined : el.x, encountered });
    }
    for (const { badge, id, summary, boxX, encountered } of summaries) {
      const drawn = current.get(id);
      const size = drawn?.text === summary && drawn.fontSize === 14 && drawn.fontFamily === DEFAULT_FONT_FAMILY && drawn.width && drawn.height
        ? { width: drawn.width, height: drawn.height }
        : measureNewText?.(summary, 14, DEFAULT_FONT_FAMILY) ?? measureLines([summary], 14, DEFAULT_FONT_FAMILY);
      const slots = summarySlots(badge, size.width, size.height, bounds, boxX);
      const inside = (slot: Box) => !bounds || containsBox(bounds, slot);
      let pos = slots.find(slot => {
        if (!inside(slot)) {
          if (frame) encountered.add(frame.id);
          return false;
        }
        const hits = across(slot).filter(b => blocks(slot, b));
        for (const hit of hits) encountered.add(hit.id);
        return !hits.length;
      });
      if (!pos) {
        riskProblems.add(badge.id);
        record(badge.id, encountered);
        pos = slots.find(inside) ?? slots[1]!;
        if (bounds && pos.y < bounds.y) pos.y = Math.min(badge.y + badge.h + 8, bounds.y + bounds.h - pos.h);
      }
      obstacles.push({ id: badge.id, ...pos });
      put({ ...locked(badge.id), id, type: 'text', text: summary, originalText: summary, x: pos.x, y: pos.y, ...size,
        fontFamily: DEFAULT_FONT_FAMILY, fontSize: 14, strokeColor: '#1e1e1e' });
    }
  }
  return { elements, remove: [...current.keys()], problems: [...problems], riskProblems: [...riskProblems], blockers };
}
