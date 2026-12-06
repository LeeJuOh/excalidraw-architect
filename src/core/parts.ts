// A part is one rectangle, the body, plus one locked line that draws its
// shape. The body holds the label and the arrow bindings and is the only
// element anyone addresses. The line is a pure function of the body, so the
// canvas server and the browser tab both rebuild it after any change
// (ADR-0016).
//
// No imports: the tab bundles this file as well as the server.

export const PART_KINDS = ['cylinder', 'queue'] as const;
export type PartKind = typeof PART_KINDS[number];

type Point = [number, number];

// The fields a server element and an Excalidraw element both have.
export interface PartElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  angle?: number;
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  roughness?: number;
  opacity?: number;
  frameId?: string | null;
  locked?: boolean;
  isDeleted?: boolean;
  points?: readonly (readonly [number, number])[];
  containerId?: string | null;
  groupIds?: readonly string[];
  customData?: Record<string, any> | null;
}

// `customData.archdraw` of a body. A cylinder body is a transparent
// rectangle, so the colours its line draws in are kept here.
interface BodyData {
  part: PartKind;
  strokeColor?: string;
  backgroundColor?: string;
}

export interface Decoration {
  id: string;
  type: 'line';
  x: number;
  y: number;
  width: number;
  height: number;
  points: Point[];
  angle: number;
  frameId: string | null;
  // The body's groups, so a group that holds a part moves and copies as one.
  groupIds: string[];
  strokeColor: string;
  backgroundColor: string;
  fillStyle: string;
  strokeWidth: number;
  strokeStyle: string;
  roughness: number;
  opacity: number;
  roundness: null;
  locked: true;
  customData: { archdraw: { decorationOf: string } };
}

export type BodyFix = Pick<PartElement, 'strokeColor' | 'backgroundColor' | 'customData'>;

export interface PartsPlan {
  bodies: Map<string, BodyFix>;
  // Decorations to create, overwrite or move, each placed right next to its
  // body: under a cylinder body, whose label it would otherwise cover, or
  // over a queue body, whose fill would otherwise cover it.
  decorations: Array<{ decoration: Decoration; bodyId: string; below: boolean }>;
  remove: string[];
}

// The cap of a cylinder stays this tall however the body is resized.
export const CYLINDER_CAP = 16;
export const PART_SIZE: Record<PartKind, { width: number; height: number }> = {
  cylinder: { width: 200, height: 80 },
  queue: { width: 200, height: 60 }
};

// Excalidraw's defaults, so a field the agent left out derives the same
// line on the server as in the tab.
const INK = '#1e1e1e';
const PAPER = '#ffffff';
const QUEUE_BARS = [34, 23, 12];
const ARC_STEPS = 16;
const SAME = 0.01;

export function partOf(el: Pick<PartElement, 'type' | 'isDeleted' | 'customData'>): PartKind | undefined {
  const part = el.customData?.archdraw?.part;
  return el.type === 'rectangle' && !el.isDeleted && PART_KINDS.includes(part) ? part : undefined;
}

export function decorationOf(el: PartElement): string | undefined {
  const of = el.customData?.archdraw?.decorationOf;
  return typeof of === 'string' ? of : undefined;
}

export const decorationId = (bodyId: string): string => `${bodyId}~deco`;

// The fill a filled cylinder's body has in the tab, and only there. It
// paints nothing, but Excalidraw does not take it for transparent, so an
// arrow binds inside the body and a click inside selects it, as on a box.
export const BODY_HIT_FILL = 'rgba(255, 255, 255, 0)';

const shown = (color: string | undefined): string | undefined =>
  color && color !== 'transparent' && color !== BODY_HIT_FILL ? color : undefined;

// A fill that paints nothing: transparent, or a hex colour with zero alpha.
const paintsNothing = (color: string): boolean =>
  color === 'transparent' || color === BODY_HIT_FILL || /^#([0-9a-f]{3}0|[0-9a-f]{6}00)$/i.test(color);

// The fill a cylinder body has in the tab: BODY_HIT_FILL while its line
// shows a fill, transparent otherwise.
export const tabBodyFill = (body: PartElement): string =>
  paintsNothing(partColors(body).backgroundColor) ? 'transparent' : BODY_HIT_FILL;

// The colours the reader sees on a part.
export function partColors(body: PartElement): { strokeColor: string; backgroundColor: string } {
  if (partOf(body) === 'cylinder') {
    const data = body.customData!.archdraw as BodyData;
    return { strokeColor: data.strokeColor ?? INK, backgroundColor: data.backgroundColor ?? PAPER };
  }
  return { strokeColor: body.strokeColor ?? INK, backgroundColor: body.backgroundColor ?? 'transparent' };
}

// A colour the agent names for a cylinder, transparent included, is a colour
// its line draws in. Written onto the body, transparent could not be told
// from the body's own.
export function withNamedColors<T extends Pick<PartElement, 'type' | 'isDeleted' | 'customData'>>(body: T, named: { strokeColor?: unknown; backgroundColor?: unknown }): T {
  if (partOf(body) !== 'cylinder') return body;
  const colors: Partial<BodyData> = {};
  for (const key of ['strokeColor', 'backgroundColor'] as const) {
    const color = named[key];
    // BODY_HIT_FILL is the tab's own. Named, it means what it paints.
    if (typeof color === 'string') colors[key] = color === BODY_HIT_FILL ? 'transparent' : color;
  }
  if (Object.keys(colors).length === 0) return body;
  return { ...body, customData: { ...body.customData, archdraw: { ...body.customData!.archdraw, ...colors } } };
}

// A cylinder body draws nothing itself. A stroke or fill written onto it, by
// an agent or from the tab's style panel, moves to the line it draws.
export function bodyFix(body: PartElement): BodyFix | null {
  if (partOf(body) !== 'cylinder') return null;
  if (body.strokeColor === 'transparent' && (body.backgroundColor === 'transparent' || body.backgroundColor === BODY_HIT_FILL)) return null;
  const data = body.customData!.archdraw as BodyData;
  const strokeColor = shown(body.strokeColor);
  const backgroundColor = shown(body.backgroundColor);
  return {
    strokeColor: 'transparent',
    backgroundColor: 'transparent',
    customData: {
      ...body.customData,
      archdraw: { ...data, ...(strokeColor ? { strokeColor } : {}), ...(backgroundColor ? { backgroundColor } : {}) }
    }
  };
}

function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= ARC_STEPS; i++) {
    const t = from + ((to - from) * i) / ARC_STEPS;
    out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
  }
  return out;
}

// Points relative to the body's top-left corner.
function outline(kind: PartKind, w: number, h: number): Point[] {
  if (kind === 'cylinder') {
    const ry = Math.min(CYLINDER_CAP, h * 0.3) / 2;
    const rx = w / 2;
    // One closed loop: the front and back of the cap, the right side, the
    // front of the base, the left side, and the front of the cap again.
    return [
      ...arc(rx, ry, rx, ry, 0, Math.PI),
      ...arc(rx, ry, rx, ry, Math.PI, 2 * Math.PI).slice(1),
      [w, h - ry],
      ...arc(rx, h - ry, rx, ry, 0, Math.PI),
      [0, ry],
      ...arc(rx, ry, rx, ry, Math.PI, 0).slice(1)
    ];
  }
  // Three bars near the right edge, as one line that runs along the body's
  // own top and bottom edges between them.
  const [a, b, c] = QUEUE_BARS.map(d => Math.max(0, w - d)) as [number, number, number];
  return [[a, 0], [a, h], [b, h], [b, 0], [c, 0], [c, h]];
}

const rotate = ([x, y]: Point, [cx, cy]: Point, angle: number): Point => [
  cx + (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle),
  cy + (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle)
];

export function decorationFor(body: PartElement): Decoration {
  const kind = partOf(body);
  if (!kind) throw new Error(`${body.id} is not a part body`);
  const w = body.width ?? 0;
  const h = body.height ?? 0;
  const abs = outline(kind, w, h);
  const xs = abs.map(p => p[0]);
  const ys = abs.map(p => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const width = Math.max(...xs) - minX, height = Math.max(...ys) - minY;
  const [x0, y0] = abs[0]!;
  const angle = body.angle ?? 0;
  // Excalidraw turns a line about the middle of its own box, and the queue's
  // box is narrower than the body's, so move that middle with the body.
  const [cx, cy] = rotate([body.x + minX + width / 2, body.y + minY + height / 2], [body.x + w / 2, body.y + h / 2], angle);
  const colors = partColors(body);
  return {
    id: decorationId(body.id),
    type: 'line',
    x: cx - width / 2 + (x0 - minX),
    y: cy - height / 2 + (y0 - minY),
    width,
    height,
    points: abs.map(([x, y]) => [x - x0, y - y0]),
    angle,
    frameId: body.frameId ?? null,
    groupIds: [...(body.groupIds ?? [])],
    strokeColor: colors.strokeColor,
    backgroundColor: kind === 'cylinder' ? colors.backgroundColor : 'transparent',
    fillStyle: body.fillStyle ?? 'solid',
    strokeWidth: body.strokeWidth ?? 2,
    strokeStyle: body.strokeStyle ?? 'solid',
    roughness: body.roughness ?? 1,
    opacity: body.opacity ?? 100,
    roundness: null,
    locked: true,
    customData: { archdraw: { decorationOf: body.id } }
  };
}

const close = (a: number | undefined, b: number): boolean => a !== undefined && Math.abs(a - b) < SAME;

function fits(el: PartElement, want: Decoration): boolean {
  if (el.type !== 'line' || el.locked !== true) return false;
  if (!close(el.x, want.x) || !close(el.y, want.y) || !close(el.width, want.width) ||
      !close(el.height, want.height) || !close(el.angle ?? 0, want.angle)) return false;
  if ((el.frameId ?? null) !== want.frameId) return false;
  if ((el.groupIds ?? []).join() !== want.groupIds.join()) return false;
  for (const key of ['strokeColor', 'backgroundColor', 'fillStyle', 'strokeWidth', 'strokeStyle', 'roughness', 'opacity'] as const) {
    if (el[key] !== want[key]) return false;
  }
  const points = el.points ?? [];
  return points.length === want.points.length &&
    points.every((p, i) => close(p[0], want.points[i]![0]) && close(p[1], want.points[i]![1]));
}

// The element drawn right before (step -1) or after (step 1) a body. A label
// is drawn right after its container wherever it sits, so labels are skipped.
function besideBody(live: PartElement[], at: number, step: 1 | -1): PartElement | undefined {
  const bodyId = live[at]!.id;
  let i = at + step;
  while (live[i]?.containerId === bodyId) i += step;
  return live[i];
}

// What must change so each live body has one fitted line right next to it
// and no line is left without its body. Running it on its own result plans
// nothing.
export function planParts(elements: Iterable<PartElement>): PartsPlan {
  const plan: PartsPlan = { bodies: new Map(), decorations: [], remove: [] };
  const live: PartElement[] = [];
  const bodies = new Map<string, number>();
  const lines: PartElement[] = [];
  for (const el of elements) {
    if (el.isDeleted) continue;
    if (partOf(el)) bodies.set(el.id, live.length);
    else if (decorationOf(el) !== undefined) lines.push(el);
    live.push(el);
  }
  const current = new Map<string, PartElement>();
  for (const line of lines) {
    const of = decorationOf(line)!;
    if (bodies.has(of) && line.id === decorationId(of)) current.set(of, line);
    else plan.remove.push(line.id);
  }
  for (const [id, at] of bodies) {
    const body = live[at]!;
    const fix = bodyFix(body);
    if (fix) plan.bodies.set(id, fix);
    const want = decorationFor(fix ? { ...body, ...fix } : body);
    const line = current.get(id);
    const below = partOf(body) === 'cylinder';
    if (!line || !fits(line, want) || besideBody(live, at, below ? -1 : 1) !== line) {
      plan.decorations.push({ decoration: want, bodyId: id, below });
    }
  }
  return plan;
}

export const planIsEmpty = (plan: PartsPlan): boolean =>
  plan.bodies.size === 0 && plan.decorations.length === 0 && plan.remove.length === 0;
