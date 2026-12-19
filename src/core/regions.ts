import type { Box } from './text-layout.js';

interface Shape extends Box { id: string }

export const containsBox = (o: Box, i: Box, tol = 0.5): boolean =>
  i.x >= o.x - tol && i.y >= o.y - tol && i.x + i.w <= o.x + o.w + tol && i.y + i.h <= o.y + o.h + tol;
export const holds = (o: Shape, i: Shape): boolean => i !== o && i.w * i.h < o.w * o.h && containsBox(o, i);

// Shapes that fully hold another shape, by a sweep over x.
export function findRegions(shapes: Shape[]): Set<string> {
  const byX = [...shapes].sort((a, b) => a.x - b.x);
  const regions = new Set<string>();
  for (const o of byX) {
    let lo = 0, hi = byX.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (byX[m]!.x < o.x - 0.5) lo = m + 1; else hi = m; }
    for (let k = lo; k < byX.length; k++) {
      const i = byX[k]!;
      if (i.x > o.x + o.w) break;
      if (holds(o, i)) { regions.add(o.id); break; }
    }
  }
  return regions;
}
