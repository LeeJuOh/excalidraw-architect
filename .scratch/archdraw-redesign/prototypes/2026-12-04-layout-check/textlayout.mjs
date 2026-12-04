// THROWAWAY: server-side text layout estimate for variant A.
// Emulates Excalidraw 0.18 wrapLine/wrapWord (CJK breaks per char, Latin per
// whitespace/hyphen) with either the repo estimator (Hangul 1.0em, other
// 0.6em, lineHeight 1.25) or a per-char table measured once in a browser.
import fs from 'node:fs';

const HANGUL = /[ᄀ-ᇿ㄰-㆏ꥠ-꥿가-힣ힰ-퟿]/;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const table = JSON.parse(fs.readFileSync(new URL('./widths.json', import.meta.url)));

export const ESTIMATORS = {
  // what src/core/frames.ts estimateTextSize does today
  current: { charEm: (ch) => (HANGUL.test(ch) ? 1 : 0.6), lineHeight: () => 1.25 },
  // A+: per-char em table measured once in Chromium (Nunito 16 / Comic Shanns 14)
  table: {
    charEm: (ch, fam) => {
      const t = fam === 8 ? table.mono : table.ascii;
      if (t[ch] !== undefined) return t[ch];
      if (CJK.test(ch)) return table.hangulMean;
      return fam === 8 ? 0.55 : 0.6;
    },
    lineHeight: (fam) => (fam === 8 || fam === 3 ? 1.25 : fam === 6 ? 1.35 : 1.25)
  }
};

export function lineWidth(s, fontSize, fam, est) {
  let w = 0; for (const ch of s) w += est.charEm(ch, fam) * fontSize; return w;
}

function tokens(line) {
  // whitespace runs, latin words (break after hyphen), each CJK char alone
  const out = []; let cur = '';
  for (const ch of line) {
    if (/\s/.test(ch)) { if (cur && !/\s/.test(cur)) { out.push(cur); cur = ''; } cur += ch; continue; }
    if (cur && /\s/.test(cur)) { out.push(cur); cur = ''; }
    if (CJK.test(ch)) { if (cur) out.push(cur); out.push(ch); cur = ''; continue; }
    cur += ch;
    if (ch === '-') { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out;
}

export function wrap(text, fontSize, fam, maxWidth, est) {
  const lines = []; let midword = false;
  for (const original of String(text).split('\n')) {
    if (lineWidth(original, fontSize, fam, est) <= maxWidth) { lines.push(original); continue; }
    let cur = ''; const toks = tokens(original);
    for (let i = 0; i < toks.length;) {
      const t = toks[i];
      if (/^\s+$/.test(t) || lineWidth(cur + t, fontSize, fam, est) <= maxWidth) { cur += t; i++; continue; }
      if (!cur) {
        if (!CJK.test(t)) midword = true;
        let piece = '';
        for (const ch of t) {
          if (lineWidth(piece + ch, fontSize, fam, est) <= maxWidth) piece += ch;
          else { if (piece) lines.push(piece); piece = ch; }
        }
        cur = piece; i++;
      } else { lines.push(cur.trimEnd()); cur = ''; }
    }
    if (cur) lines.push(cur.trimEnd());
  }
  return { lines, midword };
}

export function textBox(text, fontSize, fam, est) {
  const lines = String(text).split('\n');
  return {
    w: Math.max(...lines.map(l => lineWidth(l, fontSize, fam, est))),
    h: lines.length * fontSize * est.lineHeight(fam)
  };
}

// Excalidraw getBoundTextMaxWidth / MaxHeight / computeContainerDimensionForBoundText
export function containerMax(type, w, h) {
  if (type === 'ellipse') return { mw: Math.round(w / 2 * Math.SQRT2) - 10, mh: Math.round(h / 2 * Math.SQRT2) - 10 };
  if (type === 'diamond') return { mw: Math.round(w / 2) - 10, mh: Math.round(h / 2) - 10 };
  return { mw: w - 10, mh: h - 10 };
}
export function grownHeight(type, textH) {
  const d = Math.ceil(textH);
  if (type === 'ellipse') return Math.round((d + 10) / Math.SQRT2 * 2);
  if (type === 'diamond') return 2 * (d + 10);
  return d + 10;
}

if (process.argv[1] && process.argv[1].endsWith('textlayout.mjs')) {
  for (const s of process.argv.slice(2)) {
    const a = wrap(s, 16, 6, 190, ESTIMATORS.current); const b = wrap(s, 16, 6, 190, ESTIMATORS.table);
    console.log(JSON.stringify(s), 'A', a.lines.length, a.midword, '| A+', b.lines.length, b.midword, b.lines);
  }
}
