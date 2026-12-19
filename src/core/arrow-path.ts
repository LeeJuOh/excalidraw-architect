import type { ServerElement } from '../types.js';

// The path the tab draws for an arrow or a line, and where it puts the
// label. The layout check and the legend both read it.

export type Point = [number, number];
type Cubic = [Point, Point, Point, Point];

export function absolutePoints(el: Pick<ServerElement, 'x' | 'y' | 'points'>): Point[] {
  const raw: unknown[] = Array.isArray(el.points) ? el.points : [];
  return raw.map(p => {
    const [px, py] = Array.isArray(p) ? p as Point : [(p as { x: number }).x, (p as { y: number }).y];
    return [el.x + px, el.y + py] as Point;
  });
}

// rough.js draws a curved arrow as a Catmull-Rom spline: one cubic per segment.
export function curveSegments(P: Point[]): Cubic[] {
  const out: Cubic[] = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] ?? P[i]!, p1 = P[i]!, p2 = P[i + 1]!, p3 = P[i + 2] ?? P[i + 1]!;
    out.push([p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2]);
  }
  return out;
}

export function onCubic([a, b, c, d]: Cubic, t: number): Point {
  const u = 1 - t;
  const at = (k: 0 | 1): number => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
  return [at(0), at(1)];
}

export function pathSegments(points: Point[], curved: boolean): Point[] {
  if (!curved) return points;
  const line = [points[0]!];
  for (const seg of curveSegments(points)) for (let i = 1; i <= 12; i++) line.push(onCubic(seg, i / 12));
  return line;
}

function cubicMidpoint(seg: Cubic): Point {
  const N = 40;
  const samples: Array<[number, Point]> = [[0, seg[0]]];
  let length = 0;
  let prev = seg[0];
  for (let i = 1; i <= N; i++) {
    const p = onCubic(seg, i / N);
    length += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    samples.push([length, p]);
    prev = p;
  }
  for (const [l, p] of samples) if (l >= length / 2) return p;
  return seg[3];
}

// Whether the tab draws the path as a curve: rounded, not elbowed, with a bend.
export const isCurved = (el: Pick<ServerElement, 'roundness'> & { elbowed?: boolean }, P: Point[]): boolean =>
  !!el.roundness && !el.elbowed && P.length > 2;

// The point the tab centres an arrow's label on: the middle point, or the
// middle of the middle segment.
export function labelAnchor(P: Point[], curved: boolean): Point {
  const n = P.length;
  if (n % 2 === 1) return P[(n - 1) / 2]!;
  const i = n / 2 - 1;
  return curved ? cubicMidpoint(curveSegments(P)[i]!) : [(P[i]![0] + P[i + 1]![0]) / 2, (P[i]![1] + P[i + 1]![1]) / 2];
}
