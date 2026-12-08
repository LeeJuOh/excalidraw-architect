// Arrow fixture for scripts/check-layout.mjs, moved from the PR 03 prototype.
// Answers written BEFORE any run (12-04 resume); never regenerate them.
//
// Decision rule, also written before the run. A check goes into PR 03 when all three hold:
//   1. Fixture, all rules on: it misses no must-find case and raises at most 1 false alert.
//   2. Real scenes, all rules on: at most 0.5 false alerts per drawing (frame) on average.
//   3. It takes at most 5 ms on the 2731-element scene, model build included.
// If 2 fails but the check finds real problems the four existing checks miss, keep the rules
// that pass 2 or drop the check. Baseline: the first prototype found 16 hits on that scene.
//
// Checks: a = a bound arrow label overlaps a shape or another text.
//         b = an arrow passes through a shape that is neither its start nor its end.
//         b2 = an arrow line crosses a text (free text, box label, another arrow's label).
//         d = an arrow label hides so much of its line that too little shows on one side.
//             Added 12-09: A1 also expects d (its label is wider than its arrow), and the D
//             cases take their answers from the user's verdict on the two cell spacings.
//             Neither was checked in a tab.
// Decided up front: an arrow that crosses a boundary box holding neither of its ends, without
// touching anything inside it, is NOT a problem (a region border is a line crossing, like two
// arrows crossing). A b2 hit on the label of a box that b already reports is redundant, not false.

const box = (id, x, y, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 60, ...extra });
const txt = (id, x, y, text, extra = {}) => ({ id, type: 'text', x, y, text, fontSize: 16, ...extra });
const mono = (id, x, y, text) => txt(id, x, y, text, { fontFamily: 'comic shanns', fontSize: 14 });
const bound = (id, s, e, extra = {}) => ({ id, type: 'arrow', x: 0, y: 0, startElementId: s, endElementId: e, ...extra });
const free = (id, x, y, points, extra = {}) => ({ id, type: 'arrow', x, y, points, ...extra });

const cases = [];
const add = (id, expect, note, els) => cases.push({ id, expect, note, els });

// ---- a: bound arrow label overlaps a shape or text ----
add('A1', ['a', 'd'], 'short arrow (gap 130): 2-line label spills onto both end boxes', [
  box('a1s', 0, 0, { text: 'Order' }), box('a1e', 330, 0, { text: 'Payment' }),
  bound('a1r', 'a1s', 'a1e', { text: 'POST /v1/payments/authorize' })]);
add('A2', ['a'], 'label top runs ~5px into a box above the line; the line itself clears the box', [
  box('a2s', 0, 100, { text: 'Order' }), box('a2e', 600, 100, { text: 'Payment' }),
  box('a2n', 340, 40, { width: 120, height: 86, text: 'Audit' }),
  bound('a2r', 'a2s', 'a2e', { text: '결제 요청' })]);
// A3, A4: rebuilt after the screenshots. The first build overlapped the text boxes by 3-5px, but the
// glyphs did not touch (line-height padding). That geometry stays as the near misses A3n and A4n.
add('A3', ['a'], 'free text above the line overlaps the label glyphs ~5px; the line clears the text glyphs', [
  box('a3s', 0, 100, { text: 'Order' }), box('a3e', 600, 100, { text: 'Payment' }),
  txt('a3t', 380, 109, 'timeout 30s'),
  bound('a3r', 'a3s', 'a3e', { text: '결제 요청' })]);
add('A4', ['a'], 'two parallel arrows 10px apart: their label glyphs overlap', [
  free('a4p', 0, 0, [[0, 0], [400, 0]], { text: '결제 요청' }),
  free('a4q', 0, 10, [[0, 0], [400, 0]], { text: '재고 확인' })]);
add('A3n', [], 'near miss added after screenshots: free text box overlaps the label box 3px, glyphs clear', [
  box('a3ns', 0, 100, { text: 'Order' }), box('a3ne', 600, 100, { text: 'Payment' }),
  txt('a3nt', 380, 136, 'timeout 30s'),
  bound('a3nr', 'a3ns', 'a3ne', { text: '결제 요청' })]);
add('A4n', [], 'near miss added after screenshots: parallel arrows 14px apart, label boxes overlap 5px, glyphs clear', [
  free('a4np', 0, 0, [[0, 0], [400, 0]], { text: '결제 요청' }),
  free('a4nq', 0, 14, [[0, 0], [400, 0]], { text: '재고 확인' })]);
add('A5', [], 'near miss: label 6px below a box above the line', [
  box('a5s', 0, 100, { text: 'Order' }), box('a5e', 600, 100, { text: 'Payment' }),
  box('a5n', 340, 40, { width: 120, height: 74, text: 'Audit' }),
  bound('a5r', 'a5s', 'a5e', { text: '결제 요청' })]);
add('A6', [], 'label inside a boundary that holds both end boxes', [
  { id: 'a6g', type: 'rectangle', x: -40, y: -40, width: 680, height: 140 },
  box('a6s', 0, 0, { text: 'Order' }), box('a6e', 400, 0, { text: 'Stock' }),
  bound('a6r', 'a6s', 'a6e', { text: '재고 예약' })]);
add('A7', [], 'plain long arrow with a label, nothing near', [
  box('a7s', 0, 0, { text: 'Order' }), box('a7e', 600, 0, { text: 'Payment' }),
  bound('a7r', 'a7s', 'a7e', { text: '결제 요청' })]);
add('A8', ['a'], 'label sits on the border of a boundary the arrow leaves', [
  { id: 'a8g', type: 'rectangle', x: -40, y: -40, width: 390, height: 140 },
  box('a8s', 0, 0, { text: 'Order' }), box('a8e', 500, 0, { text: 'PG' }),
  bound('a8r', 'a8s', 'a8e', { text: '승인 요청' })]);
add('A9', [], 'label fully outside the boundary the arrow leaves', [
  { id: 'a9g', type: 'rectangle', x: -40, y: -40, width: 280, height: 140 },
  box('a9s', 0, 0, { text: 'Order' }), box('a9e', 500, 0, { text: 'PG' }),
  bound('a9r', 'a9s', 'a9e', { text: '승인 요청' })]);
add('A10', ['a'], 'curved arrow: label at the apex runs into a box above; the curve clears it', [
  free('a10r', 0, 160, [[0, 0], [150, -80], [300, 0]], { roundness: { type: 2 }, text: '재시도' }),
  box('a10n', 110, 10, { width: 80, height: 66, text: 'DLQ' })]);
add('A11', [], 'bound elbow arrow with a label, nothing near', [
  box('a11s', 0, 0, { text: 'Order' }), box('a11e', 400, 200, { text: 'Payment' }),
  bound('a11r', 'a11s', 'a11e', { elbowed: true, text: '결제 요청' })]);

// ---- b: arrow passes through a shape that is neither end ----
add('B1', ['b'], 'bound arrow A to C runs through box M between them', [
  box('b1s', 0, 0, { text: 'A' }), box('b1m', 260, 0, { text: 'M' }), box('b1e', 520, 0, { text: 'C' }),
  bound('b1r', 'b1s', 'b1e')]);
add('B2', ['b'], 'bound arrow runs through an ellipse between the ends', [
  box('b2s', 0, 0, { text: 'A' }), { id: 'b2m', type: 'ellipse', x: 260, y: -10, width: 200, height: 80, text: 'Actor' }, box('b2e', 520, 0, { text: 'C' }),
  bound('b2r', 'b2s', 'b2e')]);
add('B3', [], 'near miss: box top 6px below the line', [
  box('b3s', 0, 0, { text: 'A' }), box('b3m', 260, 36, { width: 200, height: 40 }), box('b3e', 520, 0, { text: 'C' }),
  bound('b3r', 'b3s', 'b3e')]);
add('B4', [], 'near miss: diagonal line cuts the bounding-box corner of an ellipse, not the ellipse', [
  { id: 'b4m', type: 'ellipse', x: 300, y: 40, width: 200, height: 100, text: 'Actor' },
  free('b4r', 200, 160, [[0, 0], [200, -200]])]);
add('B5', [], 'arrow leaves the boundary that holds its start', [
  { id: 'b5g', type: 'rectangle', x: -40, y: -40, width: 300, height: 140 },
  box('b5s', 0, 0, { text: 'Order' }), box('b5e', 500, 0, { text: 'PG' }),
  bound('b5r', 'b5s', 'b5e')]);
add('B6', [], 'arrow crosses a boundary that holds neither end, touching nothing inside (decided: fine)', [
  box('b6s', 0, 0, { text: 'A' }), box('b6e', 800, 0, { text: 'C' }),
  { id: 'b6g', type: 'rectangle', x: 260, y: -60, width: 300, height: 180 },
  box('b6m', 310, -50, { height: 40, text: 'Inner' }),
  bound('b6r', 'b6s', 'b6e')]);
add('B7', [], 'two free arrows cross each other', [
  free('b7p', 0, 0, [[0, 0], [300, 200]]), free('b7q', 0, 200, [[0, 0], [300, -200]])]);
add('B8', [], 'unbound arrow drawn edge to edge between two boxes', [
  box('b8s', 0, 0, { text: 'A' }), box('b8e', 400, 0, { text: 'C' }),
  free('b8r', 200, 30, [[0, 0], [200, 0]])]);
add('B9', [], 'unbound arrow overshoots 6px into its target box', [
  box('b9s', 0, 0, { text: 'A' }), box('b9e', 400, 0, { text: 'C' }),
  free('b9r', 204, 30, [[0, 0], [202, 0]])]);
add('B10', ['b'], 'unbound arrow runs through box M on its way to C', [
  box('b10s', 0, 0, { text: 'A' }), box('b10m', 260, 0, { text: 'M' }), box('b10e', 520, 0, { text: 'C' }),
  free('b10r', 204, 30, [[0, 0], [312, 0]])]);
add('B11', [], 'arrow into a cylinder body passes its grouped top cap', [
  box('b11s', 300, -200, { text: 'Order' }),
  { id: 'b11body', type: 'rectangle', x: 300, y: 20, width: 200, height: 80, groupIds: ['g_b11'] },
  { id: 'b11cap', type: 'ellipse', x: 300, y: 0, width: 200, height: 40, groupIds: ['g_b11'] },
  bound('b11r', 'b11s', 'b11body')]);
add('B12', ['b'], 'curved arrow: the curve runs through a small box the straight polyline misses', [
  free('b12r', 0, 160, [[0, 0], [40, -140], [300, 0]], { roundness: { type: 2 } })]); // box added below
add('B13', ['b'], 'unbound elbow arrow, non-orthogonal points: the tab reroutes it through a box', [
  free('b13r', 0, 0, [[0, 0], [300, 150]], { elbowed: true }),
  box('b13m', 130, 100, { width: 40, height: 30 })]);

// ---- b2: arrow line crosses a text ----
add('C1', ['b2'], 'free note text sits on the arrow line', [
  box('c1s', 0, 0, { text: 'Order' }), box('c1e', 600, 0, { text: 'Payment' }),
  txt('c1t', 330, 20, '주의: 재시도 3회'),
  bound('c1r', 'c1s', 'c1e')]);
add('C2', ['b2'], 'a vertical arrow crosses the label of a horizontal arrow', [
  box('c2s', 0, 0, { text: 'Order' }), box('c2e', 600, 0, { text: 'Payment' }),
  bound('c2r', 'c2s', 'c2e', { text: '결제 요청 · POST /payments' }),
  free('c2v', 400, -80, [[0, 0], [0, 220]])]);
add('C4', [], 'flat arrow, free-text label 2px above the line (draw/lib.mjs layout)', [
  box('c4s', 0, 0, { text: 'Order' }), box('c4e', 600, 0, { text: 'Payment' }),
  txt('c4t', 218, 6, '결제 요청'),
  bound('c4r', 'c4s', 'c4e')]);
add('C5', [], 'vertical arrow, free-text label 12px to its right', [
  box('c5s', 0, 0, { text: 'Order' }), box('c5e', 0, 240, { text: 'Payment' }),
  txt('c5t', 112, 140, '결제 요청'),
  bound('c5r', 'c5s', 'c5e')]);
add('C6', [], 'annotation arrow overshoots 4px into the text it points at', [
  txt('c6t', 200, -11, '주문 서비스 메모'),
  free('c6r', 0, 0, [[0, 0], [204, 0]])]);
add('C7', [], 'arrow starts 2px inside a note text and runs to a box', [
  txt('c7t', 0, 19, '메모: 실패 시 보상'), box('c7e', 400, 0, { text: 'Saga' }),
  free('c7r', 120, 30, [[0, 0], [276, 0]])]);
// C8, C9: first build used a guessed 196px width; moved to the tab-measured 208px, answers unchanged.
add('C8', ['b2'], 'mono contract text runs ~10px over a vertical arrow (real width)', [
  free('c8v', 400, -60, [[0, 0], [0, 160]]),
  mono('c8t', 400 - 208 + 10, 20, 'POST /v1/payments/authorize')]);
add('C9', [], 'near miss: mono contract text ends ~6px before a vertical arrow (repo estimate crosses)', [
  free('c9v', 400, -60, [[0, 0], [0, 160]]),
  mono('c9t', 400 - 208 - 6, 20, 'POST /v1/payments/authorize')]);

// ---- d: the label hides the arrow's line ----
add('D1', ['d'], 'old cell spacing, gap 120: a 2-line label leaves a few px of line on each side', [
  box('d1s', 40, 0, { text: 'Client' }), box('d1e', 360, 0, { text: 'Refund API' }),
  bound('d1r', 'd1s', 'd1e', { text: '1. 환불 요청\nPOST /refunds' })]);
add('D2', [], 'new cell spacing, gap 240: the same label leaves the line on both sides', [
  box('d2s', 40, 0, { text: 'Client' }), box('d2e', 480, 0, { text: 'Refund API' }),
  bound('d2r', 'd2s', 'd2e', { text: '1. 환불 요청\nPOST /refunds' })]);
add('D3', [], 'new cell spacing, one column, gap 160: a 2-line label on a vertical arrow', [
  box('d3s', 40, -100, { text: 'Admin' }), box('d3e', 40, 120, { text: 'Refund API' }),
  bound('d3r', 'd3s', 'd3e', { text: '수동 환불\nPOST /admin/refunds' })]);
add('D4', [], 'new cell spacing, gap 240: a 136 px label leaves 39 px on each side, an arrowhead and more, and reads well in a tab', [
  box('d4s', 40, 0, { text: 'Admin' }), box('d4e', 480, 0, { text: 'Refund API' }),
  bound('d4r', 'd4s', 'd4e', { text: '수동 환불\nPOST /admin/refunds' })]);

// B12: put a 16x16 box on the curve where it is farthest from the straight polyline.
{
  const P = [[0, 0], [40, -140], [300, 0]].map(([x, y]) => [x, y + 160]);
  const seg = (i) => {
    const p0 = P[i - 1] ?? P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] ?? P[i + 1];
    return [p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2];
  };
  const bez = ([a, b, c, d], t) => { const u = 1 - t; return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); };
  const distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  let best = null;
  for (let i = 0; i < 2; i++) for (let k = 1; k < 40; k++) {
    const p = bez(seg(i), k / 40); const d = Math.min(distSeg(p, P[0], P[1]), distSeg(p, P[1], P[2]));
    if (!best || d > best.d) best = { p, d };
  }
  if (best.d < 14) throw new Error('B12 curve too close to polyline: ' + best.d);
  cases.find(c => c.id === 'B12').els.push(box('b12m', Math.round(best.p[0] - 8), Math.round(best.p[1] - 8), { width: 16, height: 16 }));
  cases.find(c => c.id === 'B12').deviation = best.d;
}

// Lay cases on a grid. Each case gets its own frame so the screenshots carry the case id.
const COLS = 4, CW = 1100, CH = 460;
export function fixtureElements() {
  const out = [];
  cases.forEach((c, i) => {
    const cx = (i % COLS) * CW, cy = Math.floor(i / COLS) * CH;
    const ox = cx + 120, oy = cy + 160; // case-local origin
    const fid = 'f_' + c.id;
    out.push({ id: fid, type: 'frame', x: cx + 20, y: cy + 40, width: CW - 40, height: CH - 60, name: `${c.id} expect ${c.expect.join('+') || 'none'}` });
    for (const e of c.els) {
      const m = { ...e, frameId: fid };
      if (e.type !== 'arrow' || e.points) { m.x = e.x + ox; m.y = e.y + oy; }
      out.push(m);
    }
  });
  return out;
}
export const fixtureCases = cases;
