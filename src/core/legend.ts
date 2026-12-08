// The legend of a drawing (docs/canvas-guide.md, "Legend"): under a thin
// line, one row of a sample and one or two words for each mark the drawing
// uses. The canvas server derives it from the drawing after every write and
// sync, so the agent never draws it and it follows what the user deletes or
// adds. Pure: it reads only the elements it is given.

import { defaultLabelFontSize, normalizeFontFamily, type ServerElement } from '../types.js';
import { absolutePoints, isCurved, labelAnchor, type Point } from './arrow-path.js';
import { fitFrame, FRAME_MARGIN } from './frames.js';
import { layoutArrowLabel, layoutBoxLabel, lineHeightOf, measureLines } from './text-layout.js';

// What carries a mark's words: a box (any shape), an arrow or a line, or a
// free text.
type Carrier = 'shape' | 'line' | 'text';

type Sample =
  | { shape: 'box'; strokeColor: string; backgroundColor: string; strokeStyle?: 'dashed'; opacity?: number }
  | { shape: 'line'; strokeStyle: 'dashed' }
  | { shape: 'text'; text: string };

interface Mark {
  kind: string;
  // The one or two words the legend writes after the sample.
  words: string;
  // Only words on these carry the mark, and only on a dashed line when set.
  on: readonly Carrier[];
  dashed?: true;
  // A string the words must contain, so a text without any is skipped
  // without being split. Left out, every text on the carrier is read.
  hint?: string;
  // The words, one entry per line, trimmed.
  finds: (lines: readonly string[]) => boolean;
  sample: Sample;
}

const DRAWN: readonly Carrier[] = ['shape', 'line'];
const ANY: readonly Carrier[] = ['shape', 'line', 'text'];

const lastWord = (line: string | undefined): string => {
  if (!line) return '';
  const at = line.lastIndexOf(' ');
  return at < 0 ? line : line.slice(at + 1);
};
// The parts of a line joined by ` · `.
const parts = (line: string): string[] => line.split('·').map(part => part.trim());
const ends = (word: string) => (lines: readonly string[]): boolean => lastWord(lines[0]) === word;
const removed = ends('REMOVED');
// A contract number (`①` to `⑳`) starts the contract line: `① async · payment.paid`.
const contract = (part: string | undefined): string | undefined => part?.replace(/^[①-⑳]\s*/, '');
const saysAsync = (lines: readonly string[]): boolean => lines.some(line => contract(parts(line)[0]) === 'async');
// A sequence diagram's response: `return · 200 paymentId`. The word says it, so it gets no entry.
const saysReturn = (lines: readonly string[]): boolean => lines.some(line => contract(parts(line)[0]) === 'return');
// Spaces only are no label.
const hasWords = (lines: readonly string[]): boolean => lines.some(line => line !== '');
const lineStarts = (prefix: string) => (lines: readonly string[]): boolean => lines.some(line => line.startsWith(prefix));
const hasPart = (test: (part: string) => boolean) => (lines: readonly string[]): boolean => lines.some(line => parts(line).some(test));
const badge = (word: string) => (lines: readonly string[]): boolean =>
  lines.length === 1 && /^\S+( · \S+)?$/.test(lines[0]!) && parts(lines[0]!)[0] === word;

// The marks in legend order. To add a mark, add a row.
const MARKS: readonly Mark[] = [
  // "| Added | `#2f9e44` | `NEW` | `+` |" and "the mark ends the first line of its label".
  { kind: 'new', words: 'added', on: DRAWN, hint: 'NEW', finds: ends('NEW'),
    sample: { shape: 'box', strokeColor: '#2f9e44', backgroundColor: '#ffffff' } },
  // "| Changed | `#1971c2` | `CHANGED` | `~` |"
  { kind: 'changed', words: 'changed', on: DRAWN, hint: 'CHANGED', finds: ends('CHANGED'),
    sample: { shape: 'box', strokeColor: '#1971c2', backgroundColor: '#ffffff' } },
  // "| Removed | `#e03131`, `strokeStyle: \"dashed\"`, `opacity: 60` | `REMOVED` | `−` |"
  { kind: 'removed', words: 'removed', on: DRAWN, hint: 'REMOVED', finds: removed,
    sample: { shape: 'box', strokeColor: '#e03131', backgroundColor: '#ffffff', strokeStyle: 'dashed', opacity: 60 } },
  // "| The sender does not wait (asynchronous) — to and from a queue too | dashed | what it does, then `async · <contract>` |"
  // A removed line is dashed for being removed.
  { kind: 'async', words: 'async', on: ['line'], dashed: true, hint: 'async',
    finds: lines => saysAsync(lines) && !removed(lines), sample: { shape: 'line', strokeStyle: 'dashed' } },
  // "| A line the diagram kind's standard draws dashed | dashed | the label says what it is (`implements`, `batch`, `no FK`, `return`) |"
  // "`async`, `return` and the frame words get no legend entry."
  { kind: 'dashed', words: 'see label', on: ['line'], dashed: true,
    finds: lines => hasWords(lines) && !saysAsync(lines) && !saysReturn(lines) && !removed(lines), sample: { shape: 'line', strokeStyle: 'dashed' } },
  // "| `unknown: <what>` | A relationship you could not confirm in code | last line of that arrow's label |"
  { kind: 'unknown', words: 'not confirmed', on: ANY, hint: 'unknown:', finds: lineStarts('unknown:'),
    sample: { shape: 'text', text: 'unknown:' } },
  // "| `example: <situation>` | A diagram with made-up values | the info line |" — joined by ` · `.
  { kind: 'example', words: 'made-up values', on: ['text'], hint: 'example:', finds: hasPart(part => part.startsWith('example:')),
    sample: { shape: 'text', text: 'example:' } },
  // "| `no test: <what>` | ... | last line of the label of the transition or branch with no test |"
  { kind: 'no-test', words: 'untested', on: ANY, hint: 'no test:', finds: lineStarts('no test:'),
    sample: { shape: 'text', text: 'no test:' } },
  // "A badge is a 72x30 box with the badge as its 14px label, the word alone (`RISK`)." The reason lines under
  // the drawing repeat the badge word in free text, so only a box's label counts. A drawing made before
  // the letters were dropped still says `AGENT · A`.
  { kind: 'agent', words: 'agent decided', on: ['shape'], hint: 'AGENT', finds: badge('AGENT'),
    sample: { shape: 'box', strokeColor: '#7048e8', backgroundColor: '#e5dbff' } },
  // "| `RISK` | Costly if wrong or hard to undo; the user should check the code | `#e67700` | `#fff3bf` |"
  { kind: 'risk', words: 'check the code', on: ['shape'], hint: 'RISK', finds: badge('RISK'),
    sample: { shape: 'box', strokeColor: '#e67700', backgroundColor: '#fff3bf' } },
  // "| `DEFECT` | A defect you found while reading the code | `#c2255c` | `#ffdeeb` |"
  { kind: 'defect', words: 'defect found', on: ['shape'], hint: 'DEFECT', finds: badge('DEFECT'),
    sample: { shape: 'box', strokeColor: '#c2255c', backgroundColor: '#ffdeeb' } },
  // "| `proposed` | A design not in the code yet | the info line |" — joined by ` · `.
  { kind: 'proposed', words: 'not in code', on: ['text'], hint: 'proposed', finds: hasPart(part => part === 'proposed'),
    sample: { shape: 'text', text: 'proposed' } }
];

export interface LegendEntry {
  kind: string;
  words: string;
}

// The rows that can match on each carrier, with or without a dashed stroke,
// and one test that tells a text that matches none of them apart unsplit.
interface Rows {
  rows: { mark: Mark; bit: number }[];
  hint: RegExp | null;
}
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function rowsFor(on: Carrier, dashed: boolean): Rows {
  const rows = MARKS.flatMap((mark, i) => (mark.on.includes(on) && (!mark.dashed || dashed) ? [{ mark, bit: 1 << i }] : []));
  const hints = rows.map(({ mark }) => mark.hint);
  const hint = hints.some(h => h === undefined) ? null : new RegExp(hints.map(h => escape(h!)).join('|'));
  return { rows, hint };
}
// By carrier, then solid [0] or dashed [1].
const ROWS: Record<Carrier, [Rows, Rows]> = {
  shape: [rowsFor('shape', false), rowsFor('shape', true)],
  line: [rowsFor('line', false), rowsFor('line', true)],
  text: [rowsFor('text', false), rowsFor('text', true)]
};

const carrierOf = (type: string): Carrier => (type === 'text' ? 'text' : type === 'arrow' || type === 'line' ? 'line' : 'shape');

// The marks one element's words carry, one bit per row of MARKS.
function marksOf(on: Carrier, dashed: boolean, words: string | undefined): number {
  if (!words) return 0;
  const { rows, hint } = ROWS[on][dashed ? 1 : 0];
  if (rows.length === 0 || (hint && !hint.test(words))) return 0;
  const lines = (words.includes('\r') ? words.replace(/\r\n?/g, '\n') : words).split('\n').map(line => line.trim());
  let marks = 0;
  for (const { mark, bit } of rows) if (mark.finds(lines)) marks |= bit;
  return marks;
}

type Lookup = (id: string) => ServerElement | undefined;

export function legendOf(el: Pick<ServerElement, 'customData'>): string | undefined {
  const of = el.customData?.archdraw?.legendOf;
  return typeof of === 'string' ? of : undefined;
}

// The ids the legend gives its elements (legendId, wordsId, sampleId),
// whether or not the legend has one now.
export const isLegendId = (id: string): boolean => /~legend(?:~[a-z-]+(?:~sample)?)?$/.test(id);

const isLine = (type: string): boolean => type === 'arrow' || type === 'line';

const lineCount = (text: string | undefined): number => {
  let lines = 1;
  if (text) for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) lines++;
  return lines;
};
// Text the tab has not measured yet: its lines times the line height, as
// estimateTextSize has it, without measuring the width.
const textHeight = (el: ServerElement): number =>
  el.height || Math.ceil(lineCount(el.text) * (el.fontSize ?? 20) * lineHeightOf(el.fontFamily));

// The lowest of these points once the tab turns them by `angle` about the
// middle of their bounds.
function lowestTurned(P: Point[], angle: number): number {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of P) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!angle) return maxY;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, sin = Math.sin(angle), cos = Math.cos(angle);
  let low = -Infinity;
  for (const [x, y] of P) low = Math.max(low, cy + (x - cx) * sin + (y - cy) * cos);
  return low;
}

// Where the tab draws the label of an arrow or a line: centred on its anchor.
// A label's own y is not read; the tab moves it.
function labelBottom(line: ServerElement, P: Point[], height: number): number {
  return labelAnchor(P, isCurved(line, P))[1] + height / 2;
}

// The lowest edge of an element as the tab shows it: turned by its angle,
// with a box as tall as the tab grows it for the label the agent gave it,
// and with the label the agent gave an arrow, which hangs below its line.
function bottomOf(el: ServerElement): number {
  const points = el.points;
  if ((isLine(el.type) || el.type === 'freedraw') && Array.isArray(points) && points.length > 0) {
    const label = el.label?.text;
    if (!el.angle && !label) {
      let low = -Infinity;
      for (const p of points) {
        const y = Array.isArray(p) ? p[1] : p?.y;
        if (typeof y === 'number' && y > low) low = y;
      }
      return el.y + low;
    }
    const P = absolutePoints(el);
    const low = lowestTurned(P, el.angle ?? 0);
    if (!label) return low;
    const xs = P.map(p => p[0]);
    const { fontSize, fontFamily } = el.label!;
    const { h } = layoutArrowLabel([0, 0], Math.max(...xs) - Math.min(...xs), label, fontSize ?? defaultLabelFontSize(el.type), fontFamily);
    return Math.max(low, labelBottom(el, P, h));
  }
  let height = el.type === 'text' ? textHeight(el) : el.height || 0;
  if (el.label?.text && el.type !== 'text') {
    const { text, fontSize, fontFamily } = el.label;
    height = layoutBoxLabel({ type: el.type, x: el.x, y: el.y, width: el.width ?? 0, height }, text, fontSize ?? defaultLabelFontSize(el.type), fontFamily).height;
  }
  if (!el.angle) return el.y + height;
  const width = el.width || 0;
  return el.y + height / 2 + (Math.abs(width * Math.sin(el.angle)) + Math.abs(height * Math.cos(el.angle))) / 2;
}

// What one drawing holds that its legend depends on.
interface Drawing {
  frame?: ServerElement;
  marks: number;
  // The lowest edge of the drawing's own elements, legend and labels aside.
  bottom: number;
  legend: ServerElement[];
}

// One pass over the elements, by drawing. A label belongs to its box's
// drawing and is read as the box's words. A box covers its own label; the
// label of an arrow or a line hangs below it and can set the bottom. A
// legend element belongs to the drawing it names. With
// a scope, only the drawings in it are read; a legend element another drawing
// names, found in one of them, is kept as a stray of that one.
function readDrawings(elements: Iterable<ServerElement>, get: Lookup, scope?: ReadonlySet<string>): Map<string, Drawing> {
  const drawings = new Map<string, Drawing>();
  // Elements of one drawing mostly come together, so the last one is kept.
  let lastId: string | undefined;
  let last: Drawing | undefined;
  const drawing = (id: string): Drawing => {
    if (id === lastId) return last!;
    let found = drawings.get(id);
    if (!found) drawings.set(id, found = { marks: 0, bottom: -Infinity, legend: [] });
    lastId = id;
    return last = found;
  };
  const read = (id: string | null | undefined): id is string => !!id && (!scope || scope.has(id));
  for (const el of elements) {
    // Out of scope, cheaply: in another frame or in none, and not a label
    // (it goes with its box, whatever its own frameId says), a legend element
    // (legend elements are locked) or a frame.
    if (scope && !el.containerId && !el.locked) {
      const frameId = el.frameId;
      if (frameId ? !scope.has(frameId) : el.type !== 'frame') continue;
    }
    if (el.isDeleted) continue;
    const owner = legendOf(el);
    if (owner !== undefined) {
      const at = read(owner) ? owner : read(el.frameId) ? el.frameId : undefined;
      if (at) drawing(at).legend.push(el);
      continue;
    }
    if (el.type === 'frame') {
      if (read(el.id)) drawing(el.id).frame = el;
      continue;
    }
    if (el.type === 'text' && el.containerId) {
      const box = get(el.containerId);
      if (box && !box.isDeleted && legendOf(box) === undefined) {
        if (read(box.frameId)) {
          const own = drawing(box.frameId);
          own.marks |= marksOf(carrierOf(box.type), box.strokeStyle === 'dashed', el.originalText ?? el.text);
          if (isLine(box.type) && Array.isArray(box.points) && box.points.length > 0) {
            const bottom = labelBottom(box, absolutePoints(box), textHeight(el));
            if (bottom > own.bottom) own.bottom = bottom;
          }
        }
      }
      // A label whose box or arrow is gone labels nothing: the tab detaches
      // it. One on a legend element is not the drawing's.
      continue;
    }
    if (!read(el.frameId)) continue;
    const own = drawing(el.frameId);
    const bottom = bottomOf(el);
    if (bottom > own.bottom) own.bottom = bottom;
    const words = el.type === 'text' ? el.originalText ?? el.text : el.label?.text;
    if (words) own.marks |= marksOf(carrierOf(el.type), el.strokeStyle === 'dashed', words);
  }
  return drawings;
}

const entriesOf = (marks: number): Mark[] => MARKS.filter((_, i) => marks & (1 << i));

// The marks a drawing uses, in legend order. `frameElements` are the
// drawing's elements with their labels; a legend among them is not read.
export function legendFor(frameElements: readonly ServerElement[]): LegendEntry[] {
  const byId = new Map(frameElements.map(el => [el.id, el]));
  let marks = 0;
  for (const own of readDrawings(frameElements, id => byId.get(id)).values()) marks |= own.marks;
  return entriesOf(marks).map(({ kind, words }) => ({ kind, words }));
}

// ---- layout ----

const FONT = 6; // Nunito
const FONT_SIZE = 14;
const TEXT_HEIGHT = Math.ceil(FONT_SIZE * lineHeightOf(FONT));
const RULE_GAP = 40; // from the drawing's lowest edge down to the line
const FIRST_ROW = 16; // from the line down to the first row
const ROW = 24; // one row to the next
const SAMPLE_W = 28;
const SAMPLE_H = 14;
const SAMPLE_GAP = 6; // sample to words
const ENTRY_GAP = 24; // words to the next sample
const INK = '#1e1e1e';
const WORDS = '#495057';
const RULE = '#dee2e6';

// The server cannot measure text; the widths come from the table the layout
// check uses, once per string.
const widths = new Map<string, number>();
const widthOf = (text: string): number => {
  let width = widths.get(text);
  if (width === undefined) widths.set(text, width = Math.ceil(measureLines([text], FONT_SIZE, FONT).width));
  return width;
};

export const legendId = (frameId: string): string => `${frameId}~legend`;
const wordsId = (frameId: string, kind: string): string => `${frameId}~legend~${kind}`;
const sampleId = (frameId: string, kind: string): string => `${frameId}~legend~${kind}~sample`;

function base(id: string, frameId: string, x: number, y: number): Partial<ServerElement> {
  return {
    id, x, y, angle: 0, frameId, locked: true, isDeleted: false, groupIds: [], opacity: 100,
    customData: { archdraw: { legendOf: frameId } }
  };
}

const text = (id: string, frameId: string, x: number, y: number, value: string, strokeColor: string): ServerElement => ({
  ...base(id, frameId, x, y),
  type: 'text', width: widthOf(value), height: TEXT_HEIGHT, text: value, originalText: value,
  fontSize: FONT_SIZE, fontFamily: FONT, textAlign: 'left', verticalAlign: 'top', containerId: null,
  strokeColor, backgroundColor: 'transparent'
} as ServerElement);

const line = (id: string, frameId: string, x: number, y: number, width: number, style: { strokeColor: string; strokeWidth: number; strokeStyle: string }): ServerElement => ({
  ...base(id, frameId, x, y),
  type: 'line', width, height: 0, points: [[0, 0], [width, 0]], backgroundColor: 'transparent',
  fillStyle: 'solid', roughness: 0, roundness: null, ...style
} as ServerElement);

function sampleOf(frameId: string, mark: Mark, x: number, y: number): ServerElement {
  const id = sampleId(frameId, mark.kind);
  const { sample } = mark;
  if (sample.shape === 'text') return text(id, frameId, x, y, sample.text, INK);
  if (sample.shape === 'line') {
    return line(id, frameId, x, y + Math.round(TEXT_HEIGHT / 2), SAMPLE_W, { strokeColor: INK, strokeWidth: 2, strokeStyle: sample.strokeStyle });
  }
  return {
    ...base(id, frameId, x, y + Math.round((TEXT_HEIGHT - SAMPLE_H) / 2)),
    type: 'rectangle', width: SAMPLE_W, height: SAMPLE_H, strokeColor: sample.strokeColor,
    backgroundColor: sample.backgroundColor, fillStyle: 'solid', strokeWidth: 2,
    strokeStyle: sample.strokeStyle ?? 'solid', roughness: 0, roundness: null, opacity: sample.opacity ?? 100
  } as ServerElement;
}

const sampleWidth = (mark: Mark): number => (mark.sample.shape === 'text' ? widthOf(mark.sample.text) : SAMPLE_W);

// The legend of one drawing as the server draws it: the line across the
// drawing at its left margin, then the entries left to right, wrapping at
// the right margin. Coordinates are whole pixels, so a tab that sends them
// back sends the same numbers.
function layout(frame: ServerElement, marks: Mark[], bottom: number): ServerElement[] {
  const left = Math.round(frame.x + FRAME_MARGIN);
  const right = Math.max(left + SAMPLE_W, Math.round(frame.x + (frame.width ?? 0) - FRAME_MARGIN));
  const ruleY = Math.ceil(bottom) + RULE_GAP;
  const out: ServerElement[] = [line(legendId(frame.id), frame.id, left, ruleY, right - left, { strokeColor: RULE, strokeWidth: 1, strokeStyle: 'solid' })];
  let x = left;
  let y = ruleY + FIRST_ROW;
  for (const mark of marks) {
    const sampleW = sampleWidth(mark);
    const width = sampleW + SAMPLE_GAP + widthOf(mark.words);
    if (x > left && x + width > right) {
      x = left;
      y += ROW;
    }
    out.push(sampleOf(frame.id, mark, x, y));
    out.push(text(wordsId(frame.id, mark.kind), frame.id, x + sampleW + SAMPLE_GAP, y, mark.words, WORDS));
    x += width + ENTRY_GAP;
  }
  return out;
}

const SAME = 0.01;
const close = (a: number | undefined, b: number | undefined): boolean => a !== undefined && b !== undefined && Math.abs(a - b) < SAME;

// Whether an element already is the legend element the server would draw.
// Only what the server decides is compared: a tab measures text again and
// fills in fields of its own.
function fits(el: ServerElement, want: ServerElement): boolean {
  if (el.type !== want.type || el.locked !== true || (el.frameId ?? null) !== want.frameId ||
      !close(el.x, want.x) || !close(el.y, want.y) || (el.angle ?? 0) !== 0 ||
      (el.opacity ?? 100) !== want.opacity || el.strokeColor !== want.strokeColor) return false;
  if (want.type === 'text') {
    return (el.originalText ?? el.text) === want.text && el.fontSize === want.fontSize &&
      normalizeFontFamily(el.fontFamily) === want.fontFamily && !el.containerId &&
      ((el as ServerElement & { textAlign?: string }).textAlign ?? 'left') === 'left';
  }
  if (el.strokeWidth !== want.strokeWidth || el.strokeStyle !== want.strokeStyle || el.roughness !== want.roughness) return false;
  if (want.type === 'line') {
    const points = Array.isArray(el.points) ? el.points : [];
    return points.length === 2 && points.every((p: unknown, i: number) =>
      Array.isArray(p) && close(p[0], want.points[i][0]) && close(p[1], want.points[i][1]));
  }
  return close(el.width, want.width) && close(el.height, want.height) &&
    el.backgroundColor === want.backgroundColor && el.fillStyle === want.fillStyle;
}

export interface LegendPlan {
  // Legend elements to create, or to overwrite with these fields.
  elements: ServerElement[];
  remove: string[];
  // Frames that grow to hold their legend: the new geometry.
  frames: Map<string, Geometry>;
}

type Geometry = Pick<ServerElement, 'x' | 'y' | 'width' | 'height'>;
const geometryOf = (frame: ServerElement): Geometry => ({ x: frame.x, y: frame.y, width: frame.width, height: frame.height });

// The legend laid out at the width its frame ends up with. An entry wider
// than the frame grows it; the row is laid out again at the grown width, so
// the next fit draws the same legend. One pass more is enough: then every
// entry is at most as wide as the row.
function layoutGrown(frame: ServerElement, marks: Mark[], bottom: number): ServerElement[] {
  const want = layout(frame, marks, bottom);
  const wide = geometryOf(frame) as ServerElement;
  if (!fitFrame(wide, want) || wide.width === frame.width) return want;
  return layout({ ...frame, x: wide.x, width: wide.width }, marks, bottom);
}

function planDrawing(plan: LegendPlan, frame: ServerElement | undefined, marks: number, bottom: number, legend: readonly ServerElement[]): void {
  // No legend for a drawing without marks or without a size to lay one out in.
  const want = frame && marks && frame.width && frame.height && bottom > -Infinity
    ? layoutGrown(frame, entriesOf(marks), bottom)
    : [];
  const current = new Map(legend.map(el => [el.id, el]));
  for (const el of want) {
    const found = current.get(el.id);
    if (!found || !fits(found, el)) plan.elements.push(el);
  }
  const wanted = new Set(want.map(el => el.id));
  for (const el of legend) if (!wanted.has(el.id)) plan.remove.push(el.id);
  if (want.length > 0) {
    const grown = geometryOf(frame!) as ServerElement;
    if (fitFrame(grown, want)) plan.frames.set(frame!.id, geometryOf(grown));
  }
}

const emptyPlan = (): LegendPlan => ({ elements: [], remove: [], frames: new Map() });

// What must change so one drawing's legend lists the marks it uses, under
// everything else in it. `drawing` is the frame's elements with their labels,
// `legend` the legend elements that name the frame.
export function planLegend(frame: ServerElement, drawing: readonly ServerElement[], legend: readonly ServerElement[]): LegendPlan {
  const plan = emptyPlan();
  const byId = new Map(drawing.map(el => [el.id, el]));
  const own = readDrawings(drawing, id => byId.get(id)).get(frame.id);
  planDrawing(plan, frame, own?.marks ?? 0, own?.bottom ?? -Infinity, legend);
  return plan;
}

// planLegend for every drawing on the canvas in one pass, and the removal of
// legend elements whose drawing is gone or that a copy took into another
// frame. A scope limits it to those drawings: the ones a write touched.
// Running it on its own result plans nothing.
export function planLegends(store: ReadonlyMap<string, ServerElement>, scope?: ReadonlySet<string>): LegendPlan {
  const plan = emptyPlan();
  for (const { frame, marks, bottom, legend } of readDrawings(store.values(), id => store.get(id), scope).values()) {
    if (legend.length > 0 || (frame && marks)) planDrawing(plan, frame, marks, bottom, legend);
  }
  return plan;
}

export const legendPlanIsEmpty = (plan: LegendPlan): boolean =>
  plan.elements.length === 0 && plan.remove.length === 0 && plan.frames.size === 0;
