// THROWAWAY PROTOTYPE (proto-06). Not repo code.
// A part = one invisible-or-visible rectangle "body" (holds the label and the
// arrow bindings, the only element the user or agent addresses) plus one
// derived, locked "deco" line that draws the shape. The deco is a pure
// function of the body's x/y/width/height, so the server and the tab can
// both re-derive it.

export const CAP_MAX = 20;
const N = 16;

const part = (el) => el?.customData?.archdrawPart;

function arc(cx, cy, rx, ry, t0, t1) {
  const out = [];
  for (let i = 0; i <= N; i++) {
    const t = t0 + ((t1 - t0) * i) / N;
    out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
  }
  return out;
}

// Absolute points (relative to body top-left) for the deco line.
function shapePoints(kind, w, h) {
  if (kind === 'cylinder') {
    const cap = Math.min(CAP_MAX, h * 0.3);
    const ry = cap / 2, rx = w / 2;
    const frontTop = arc(rx, ry, rx, ry, 0, Math.PI);              // TR -> TL, lower half
    const backTop = arc(rx, ry, rx, ry, Math.PI, 2 * Math.PI);     // TL -> TR, upper half
    const bottom = arc(rx, h - ry, rx, ry, 0, Math.PI);            // BR -> BL, lower half
    const retrace = arc(rx, ry, rx, ry, Math.PI, 0);               // TL -> TR again, closes the loop
    return [...frontTop, ...backTop.slice(1), [w, h - ry], ...bottom, [0, ry], ...retrace.slice(1)];
  }
  if (kind === 'queue') {
    const xs = [w - 34, w - 23, w - 12];
    // one serpentine line; its connectors run on the body's own top/bottom edge
    return [[xs[0], 0], [xs[0], h], [xs[1], h], [xs[1], 0], [xs[2], 0], [xs[2], h]];
  }
  throw new Error(`unknown part kind ${kind}`);
}

// Fields of the deco element for a body. Points are normalised so the first
// point is [0, 0], which is what Excalidraw's restore expects.
export function decoGeometry(body) {
  const kind = part(body).kind;
  const abs = shapePoints(kind, body.width, body.height);
  const [x0, y0] = abs[0];
  const points = abs.map(([x, y]) => [x - x0, y - y0]);
  const xs = abs.map((p) => p[0]), ys = abs.map((p) => p[1]);
  return {
    x: body.x + x0,
    y: body.y + y0,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    points,
    frameId: body.frameId ?? null,
    angle: body.angle ?? 0,
  };
}

export function decoStyle(body) {
  const kind = part(body).kind;
  return {
    type: 'line',
    strokeColor: kind === 'cylinder' ? '#1e1e1e' : (body.strokeColor ?? '#1e1e1e'),
    backgroundColor: kind === 'cylinder' ? '#ffffff' : 'transparent',
    fillStyle: 'solid',
    strokeWidth: body.strokeWidth ?? 1,
    roughness: body.roughness ?? 1,
    roundness: null,
    locked: true,
    customData: { archdrawPart: { kind, role: 'deco', bodyId: body.id } },
  };
}

const close = (a, b) => Math.abs(a - b) < 0.01;
function sameGeometry(deco, g) {
  if (!close(deco.x, g.x) || !close(deco.y, g.y)) return false;
  if ((deco.frameId ?? null) !== g.frameId) return false;
  if (!deco.points || deco.points.length !== g.points.length) return false;
  return deco.points.every((p, i) => close(p[0], g.points[i][0]) && close(p[1], g.points[i][1]));
}

// Plan what must change so every live body has exactly one fitted deco.
// Returns { update: Map<id, geometry>, create: [body], remove: [decoId] }.
export function planRefit(elements) {
  const bodies = new Map();
  for (const el of elements) if (!el.isDeleted && part(el)?.role === 'body') bodies.set(el.id, el);
  const seen = new Set();
  const update = new Map(), remove = [], create = [];
  for (const el of elements) {
    const p = part(el);
    if (el.isDeleted || p?.role !== 'deco') continue;
    const body = bodies.get(p.bodyId);
    if (!body || seen.has(p.bodyId)) { remove.push(el.id); continue; }
    seen.add(p.bodyId);
    const g = decoGeometry(body);
    if (!sameGeometry(el, g)) update.set(el.id, g);
  }
  for (const body of bodies.values()) if (!seen.has(body.id)) create.push(body);
  return { update, create, remove, empty: update.size + create.length + remove.length === 0 };
}
