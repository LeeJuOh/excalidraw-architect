import { CHANGE_KINDS, DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE, type Change, type ChangeKind, type ServerElement } from '../types.js';
import { absolutePoints, isCurved, labelAnchor, pathSegments, type Point } from './arrow-path.js';
import { containsBox, findRegions } from './regions.js';
import { type Box, lineHeightOf, measureLines, wrapText } from './text-layout.js';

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
  return /~change~\d+~*(?:~text)?$/.test(id);
}

export function isHorizontal(points: readonly (readonly [number, number])[]): boolean {
  return points.length >= 2 && points.every(p => Math.abs(p[1] - points[0]![1]) < 0.001);
}

const colors: Record<ChangeKind, [string, string]> = {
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

interface Target { el: Element; kind: ChangeKind; x: number; bottom: number; slot: number }
interface Obstacle extends Box { id: string; badge?: boolean }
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
const badgeWidth = (kind: ChangeKind) => kind === 'NEW' ? 72 : 92;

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

export function planAnnotations(input: Iterable<Element>) {
  const elements: ServerElement[] = [];
  const problems = new Set<string>();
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
      if (el.customData?.archdraw?.change) drawings.set(el.frameId ?? '', []);
    }
  }
  const put = (next: ServerElement) => {
    if (!same(current.get(next.id), next)) elements.push(next);
    current.delete(next.id);
  };
  if (drawings.size) for (const el of live) drawings.get(el.frameId ?? '')?.push(el);
  for (const [key, scene] of drawings) {
    const frame = frames.get(key);
    const obstacles: Obstacle[] = [];
    const shapes: Obstacle[] = [];
    const paths: Line[] = [];
    const targets: Target[] = [];
    for (const el of scene) {
      if (el.customData?.archdraw?.legendOf || el.customData?.archdraw?.decorationOf) continue;
      const change: Change | undefined = el.customData?.archdraw?.change;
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
        if (typeof change === 'string' && CHANGE_KINDS.includes(change)) {
          targets.push({ el, kind: change, x: el.x + badgeWidth(change)/2, bottom: el.y, slot: 0 });
        }
        continue;
      }
      const layout = arrowLabel(el, labels.get(el.id));
      if (!layout) { if (change) problems.add(el.id); continue; }
      const { x, y, top, path, source, lines, size, family, box } = layout;
      paths.push({ id: el.id, points: pathSegments(path, isCurved(el, path)) });
      obstacles.push(...arrowhead(el, path[0]!, path[1]!, el.startArrowhead),
        ...arrowhead(el, path.at(-1)!, path.at(-2)!, el.endArrowhead === undefined ? 'arrow' : el.endArrowhead));
      if (source) obstacles.push(box);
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
    obstacles.push(...shapes);
    targets.sort((a,b) => Number(a.el.type === 'arrow') - Number(b.el.type === 'arrow'));
    for (const { el, kind, x, bottom, slot } of targets) {
      const w = badgeWidth(kind);
      const pos: Obstacle = { id: el.id, x: x - w/2, y: bottom - 30, w, h: 30, badge: true };
      const nearby = obstacles.filter(b => b.x < pos.x + w && b.x + b.w > pos.x);
      nearby.push(...lineObstacles(paths, pos.x, pos.x + w));
      const blocked = () => nearby.filter(b => intersects(pos, b) && !(regions.has(b.id) && containsBox(b, pos)));
      const encountered = new Set<string>();
      for (let n = 0; n < 5; n++) {
        const hits = blocked();
        if (!hits.length) break;
        for (const hit of hits) {
          encountered.add(hit.id);
          if (hit.badge && hit.id === el.id && Math.abs(hit.x + hit.w/2 - x) < Math.max(hit.w, w)/2) problems.add(el.id);
        }
        const y = Math.min(...hits.map(b => b.y)) - 34;
        if (bottom - 30 - y > 120 || (frame && y < frame.y)) break;
        pos.y = y;
      }
      if (blocked().length || frame && !containsBox({ x: frame.x, y: frame.y, w: frame.width ?? 0, h: frame.height ?? 0 }, pos)) {
        problems.add(el.id);
        if (frame) encountered.add(frame.id);
        for (const id of blockers.get(el.id) ?? []) encountered.add(id);
        blockers.set(el.id, encountered);
      }
      obstacles.push(pos);
      let id = el.id + '~change~' + slot;
      while (occupied.has(id) || occupied.has(id + '~text')) id += '~';
      const base = { frameId: el.frameId ?? null, locked: true, opacity: 100, roughness: 0,
        customData: { archdraw: { annotationOf: el.id } } };
      const [strokeColor, backgroundColor] = colors[kind];
      put({ ...base, id, type: 'rectangle', x: pos.x, y: pos.y, width: w, height: 30, strokeColor, backgroundColor,
        fillStyle: 'solid', strokeStyle: 'solid', strokeWidth: 1 });
      const size = measureLines([kind], 14, DEFAULT_FONT_FAMILY);
      put({ ...base, id: id + '~text', type: 'text', text: kind, originalText: kind,
        x: x - size.width/2, y: pos.y + 15 - size.height/2, ...size,
        fontFamily: DEFAULT_FONT_FAMILY, fontSize: 14, strokeColor: '#1e1e1e' });
    }
  }
  return { elements, remove: [...current.keys()], problems: [...problems], blockers };
}
