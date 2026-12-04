import { DEFAULT_FONT_FAMILY, normalizeFontFamily } from '../types.js';
import { FONT_WIDTHS, TEXT_WIDTH_CHARS } from './text-widths.js';

// How the browser tab will lay a text out, worked out on the server, which has
// no fonts. Widths come from a table measured once in a tab; line breaking and
// container sizes follow Excalidraw 0.18 (wrapText, getBoundTextMaxWidth,
// computeContainerDimensionForBoundText).

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Font {
  lineHeight: number;
  cjk: number;
  other: number;
  latin: Float64Array;
  rest: Map<number, number>;
}

const LATIN_END = 0x100;

function buildFont(lineHeight: number, cjk: number, ems: number[]): Font {
  const latin = new Float64Array(LATIN_END).fill(NaN);
  const rest = new Map<number, number>();
  Array.from(TEXT_WIDTH_CHARS).forEach((ch, i) => {
    const cp = ch.codePointAt(0)!;
    const em = ems[i] ?? NaN;
    if (cp < LATIN_END) latin[cp] = em;
    else rest.set(cp, em);
  });
  // A character the table lacks counts as wide as a digit.
  return { lineHeight, cjk, other: latin[0x30]!, latin, rest };
}

const FONTS = new Map<number, Font>(
  Object.entries(FONT_WIDTHS).map(([id, f]) => [Number(id), buildFont(f.lineHeight, f.cjk, f.ems)])
);

// A family the table does not know (an old or custom font id) is measured as
// the default font.
function fontOf(fontFamily: string | number | undefined): Font {
  return FONTS.get(normalizeFontFamily(fontFamily) ?? DEFAULT_FONT_FAMILY) ?? FONTS.get(DEFAULT_FONT_FAMILY)!;
}

export function lineHeightOf(fontFamily: string | number | undefined): number {
  return fontOf(fontFamily).lineHeight;
}

// Han, kana and Hangul: one character is one line-break opportunity, and all
// share the measured Hangul width.
function isCjk(cp: number): boolean {
  return (cp >= 0xac00 && cp <= 0xd7ff) || (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0x1100 && cp <= 0x11ff) || (cp >= 0x2e80 && cp <= 0x2fdf) ||
    (cp >= 0x3040 && cp <= 0x30ff) || (cp >= 0x3130 && cp <= 0x318f) ||
    (cp >= 0x31f0 && cp <= 0x31ff) || (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0xa960 && cp <= 0xa97f) || (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xff66 && cp <= 0xffdc) || (cp >= 0x20000 && cp <= 0x3ffff);
}

function charEm(cp: number, font: Font): number {
  if (cp < LATIN_END) {
    const em = font.latin[cp]!;
    return Number.isNaN(em) ? font.other : em;
  }
  return font.rest.get(cp) ?? (isCjk(cp) ? font.cjk : font.other);
}

function lineWidth(line: string, fontSize: number, font: Font): number {
  let em = 0;
  for (let i = 0; i < line.length; i++) {
    const cp = line.codePointAt(i)!;
    if (cp > 0xffff) i++;
    em += charEm(cp, font);
  }
  return em * fontSize;
}

const isSpace = (s: string): boolean => /^\s+$/.test(s);
const isCjkChar = (ch: string): boolean => isCjk(ch.codePointAt(0)!);

// Whitespace runs, Latin words (a hyphen ends one) and single CJK characters.
function tokens(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of line) {
    if (/\s/.test(ch)) {
      if (cur && !isSpace(cur)) { out.push(cur); cur = ''; }
      cur += ch;
      continue;
    }
    if (cur && isSpace(cur)) { out.push(cur); cur = ''; }
    if (isCjkChar(ch)) {
      if (cur) out.push(cur);
      out.push(ch);
      cur = '';
      continue;
    }
    cur += ch;
    if (ch === '-') { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out;
}

export interface WrappedText {
  lines: string[];
  // A Latin word was too long for a line and is cut between two letters.
  midword: boolean;
}

export function wrapText(text: string, fontSize: number, fontFamily: string | number | undefined, maxWidth: number): WrappedText {
  const font = fontOf(fontFamily);
  const width = (s: string): number => lineWidth(s, fontSize, font);
  const lines: string[] = [];
  let midword = false;
  if (!Number.isFinite(maxWidth) || maxWidth < 0) return { lines: String(text).split('\n'), midword };
  for (const original of String(text).split('\n')) {
    if (width(original) <= maxWidth) {
      lines.push(original);
      continue;
    }
    let cur = '';
    for (const token of tokens(original)) {
      if (isSpace(token) || width(cur + token) <= maxWidth) {
        cur += token;
        continue;
      }
      if (cur) {
        lines.push(cur.trimEnd());
        cur = '';
        if (width(token) <= maxWidth) { cur = token; continue; }
      }
      if (!isCjkChar(token)) midword = true;
      let piece = '';
      for (const ch of token) {
        if (width(piece + ch) <= maxWidth) piece += ch;
        else {
          if (piece) lines.push(piece);
          piece = ch;
        }
      }
      cur = piece;
    }
    if (cur) lines.push(cur.trimEnd());
  }
  return { lines, midword };
}

// Size of the text box Excalidraw draws for these lines: the widest line by
// the line count times the family's line height.
export function measureLines(lines: string[], fontSize: number, fontFamily: string | number | undefined): { width: number; height: number } {
  const font = fontOf(fontFamily);
  let width = 0;
  for (const line of lines) width = Math.max(width, lineWidth(line, fontSize, font));
  return { width, height: lines.length * fontSize * font.lineHeight };
}

const BOUND_TEXT_PADDING = 5;

export function boundTextMaxSize(type: string, width: number, height: number): { maxWidth: number; maxHeight: number } {
  const pad = BOUND_TEXT_PADDING * 2;
  if (type === 'ellipse') {
    return { maxWidth: Math.round((width / 2) * Math.SQRT2) - pad, maxHeight: Math.round((height / 2) * Math.SQRT2) - pad };
  }
  if (type === 'diamond') {
    return { maxWidth: Math.round(width / 2) - pad, maxHeight: Math.round(height / 2) - pad };
  }
  return { maxWidth: width - pad, maxHeight: height - pad };
}

// The container height the tab grows to when a label is taller than fits.
export function grownContainerHeight(type: string, textHeight: number): number {
  const d = Math.ceil(textHeight);
  const pad = BOUND_TEXT_PADDING * 2;
  if (type === 'ellipse') return Math.round(((d + pad) / Math.SQRT2) * 2);
  if (type === 'diamond') return 2 * (d + pad);
  return d + pad;
}

export interface LabelLayout {
  // The label's text box, centred in the container.
  box: Box;
  // The container height after the tab grows it to fit the label.
  height: number;
  midword: boolean;
}

export function layoutBoxLabel(
  container: { type: string; x: number; y: number; width: number; height: number },
  text: string,
  fontSize: number,
  fontFamily: string | number | undefined
): LabelLayout {
  const { maxWidth, maxHeight } = boundTextMaxSize(container.type, container.width, container.height);
  const { lines, midword } = wrapText(text, fontSize, fontFamily, maxWidth);
  const size = measureLines(lines, fontSize, fontFamily);
  const height = size.height > maxHeight ? grownContainerHeight(container.type, size.height) : container.height;
  return {
    box: {
      x: container.x + (container.width - size.width) / 2,
      y: container.y + (height - size.height) / 2,
      w: size.width,
      h: size.height
    },
    height,
    midword
  };
}

// An arrow label wraps at 0.7 of the arrow's width, but never narrower than
// 11 characters' worth of font size, and sits centred on the label anchor.
export function layoutArrowLabel(
  anchor: [number, number],
  arrowWidth: number,
  text: string,
  fontSize: number,
  fontFamily: string | number | undefined
): Box {
  const maxWidth = Math.max(0.7 * arrowWidth, 11 * fontSize);
  const { lines } = wrapText(text, fontSize, fontFamily, maxWidth);
  const size = measureLines(lines, fontSize, fontFamily);
  return { x: anchor[0] - size.width / 2, y: anchor[1] - size.height / 2, w: size.width, h: size.height };
}
