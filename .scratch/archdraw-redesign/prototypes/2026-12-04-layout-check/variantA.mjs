// THROWAWAY variant A: geometry from the server store with estimated text.
import fs from 'node:fs';
import { ESTIMATORS, wrap, textBox, containerMax, grownHeight } from './textlayout.mjs';

new Function(fs.readFileSync(new URL('./core.js', import.meta.url), 'utf8'))();
export const Core = globalThis.ProtoCore;

export function fromServer(elements, estName = 'current') {
  const est = ESTIMATORS[estName];
  const items = [];
  const byId = new Map(elements.map(e => [e.id, e]));
  for (const e of elements) {
    const groups = e.groupIds || [];
    if (e.type === 'frame') { items.push({ id: e.id, kind: 'frame', x: e.x, y: e.y, w: e.width, h: e.height, groups }); continue; }
    if (e.type === 'arrow' || e.type === 'line' || e.type === 'freedraw') {
      if (Array.isArray(e.points) && e.points.length) items.push({ id: e.id, kind: 'linear', ...Core.linearBox({ x: e.x, y: e.y, points: e.points.map(p => Array.isArray(p) ? p : [p.x, p.y]) }), frameId: e.frameId, groups });
      continue;
    }
    if (e.type === 'text') {
      if (e.containerId && byId.get(e.containerId)) continue; // synced bound text: handled with its container
      const fs_ = e.fontSize ?? 16, fam = e.fontFamily ?? 6;
      const b = e.width && e.height ? { w: e.width, h: e.height } : textBox(e.text ?? '', fs_, fam, est);
      items.push({ id: e.id, kind: 'text', x: e.x, y: e.y, w: b.w, h: b.h, frameId: e.frameId, groups });
      continue;
    }
    if (!Core.SHAPES.has(e.type)) continue;
    let w = e.width ?? 0, h = e.height ?? 0;
    const label = e.label?.text;
    if (label) {
      const fs_ = e.label.fontSize ?? 16, fam = e.label.fontFamily ?? 6;
      const { mw, mh } = containerMax(e.type, w, h);
      const r = wrap(label, fs_, fam, mw, est);
      const th = r.lines.length * fs_ * est.lineHeight(fam);
      const tw = Math.max(...r.lines.map(l => textBox(l, fs_, fam, est).w));
      let grew = 0;
      if (th > mh) { const nh = grownHeight(e.type, th); grew = nh - h; h = nh; }
      items.push({ id: e.id + '#label', kind: 'label', x: e.x + (w - tw) / 2, y: e.y + (h - th) / 2, w: tw, h: th, frameId: e.frameId, containerId: e.id, groups,
        labelIssue: { grew, midword: r.midword } });
    }
    items.push({ id: e.id, kind: 'shape', type: e.type, x: e.x, y: e.y, w, h, frameId: e.frameId, groups });
  }
  return items;
}
