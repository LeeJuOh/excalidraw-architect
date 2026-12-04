// Layout-check fixture for scripts/check-layout.mjs, moved from the PR 03
// prototype. The expected answers were written before any detector ran;
// never regenerate them.
// Categories: overlap (shape-shape), label (bound label does not fit: box
// grows or a Latin word is split), frame (member sticks out of its frame and
// is clipped), text (free text or label overlaps another element).
// `post` = edits applied through /api/elements/sync after the batch, to stand
// in for a user drag (the server grows frames on every agent write).

const K4 = '주문이 확정되면 재고를 차감하고 결제 결과를 기다린 뒤 실패하면 보상 트랜잭션으로 재고를 되돌리는 오케스트레이터'; // real 4 lines, repo estimate 5
const E6 = 'Collects order events, batches them per tenant, retries failed deliveries with backoff and reports dead letters to the operator console'; // real 6
const L3 = 'Payment gateway adapter for card and bank transfers'; // 3 lines

const box = (id, x, y, extra = {}) => ({ id, type: 'rectangle', x, y, width: 200, height: 60, ...extra });
const txt = (id, x, y, text, extra = {}) => ({ id, type: 'text', x, y, text, ...extra });

const cases = [];
const add = (id, expect, note, els) => cases.push({ id, expect, note, els });

// ---- frame S: shape-shape (origin 0,0) ----
const S = (dx, dy, els) => els.map(e => ({ ...e, x: e.x + dx, y: e.y + dy, frameId: 'fS' }));
add('S1', ['overlap'], 'two boxes overlap 40px', S(40, 60, [box('s1a', 0, 0, { text: 'Order API' }), box('s1b', 160, 0, { text: 'Payment API' })]));
add('S2', ['overlap'], 'box and ellipse overlap', S(500, 60, [box('s2a', 0, 0, { text: 'Gateway' }), { id: 's2b', type: 'ellipse', x: 60, y: 40, width: 200, height: 60, text: '구매자' }]));
add('S3', [], 'near miss: 8px gap', S(900, 60, [box('s3a', 0, 0, { text: 'Stock' }), box('s3b', 208, 0, { text: 'Ledger' })]));
add('S4', [], 'containment: boundary holds two boxes and a title', S(40, 260, [
  { id: 's4b', type: 'rectangle', x: 0, y: 0, width: 560, height: 140, strokeStyle: 'solid' },
  txt('s4t', 10, 8, '우리 시스템'), box('s4x', 40, 50, { text: 'Order API' }), box('s4y', 320, 50, { text: 'Stock API' })]));
add('S5', [], 'near miss: ellipse bboxes overlap 20x20 at corners, ink ~14px apart', S(700, 260, [
  { id: 's5a', type: 'ellipse', x: 0, y: 0, width: 200, height: 60, text: '구매자' },
  { id: 's5b', type: 'ellipse', x: 180, y: 40, width: 200, height: 60, text: '판매자' }]));
add('S6', [], 'arrow bound to both boxes', S(1000, 480, [box('s6a', 0, 0, { text: 'A' }), box('s6b', 320, 0, { text: 'B' }),
  { id: 's6r', type: 'arrow', x: 200, y: 30, points: [[0, 0], [120, 0]], start: { id: 's6a' }, end: { id: 's6b' } }]));
add('S9', ['overlap', 'label'], 'Korean 4-line label grows the box into the box 20px below', S(40, 480, [box('s9a', 0, 0, { text: K4 }), box('s9b', 0, 80, { text: 'Inventory' })]));
add('S10', ['label'], '3-line label grows 15px, box 30px below stays clear', S(500, 480, [box('s10a', 0, 0, { text: L3 }), box('s10b', 0, 90, { text: 'Ledger' })]));

// ---- frame L: bound labels (origin 0,900) ----
const L = (col, row, id, text, extra = {}) => box(id, 40 + col * 320, 960 + row * 200, { text, frameId: 'fL', ...extra });
add('L1', [], 'Korean short label', [L(0, 0, 'l1', '주문 알림 서비스')]);
add('L2', [], 'near miss: English one line, 4px slack', [L(1, 0, 'l2', 'Order Notification Service')]);
add('L2b', [], 'name + code line', [L(2, 0, 'l2b', '주문 알림\nservice · order-api')]);
add('L3', ['label'], 'English 3 lines', [L(3, 0, 'l3', L3)]);
add('L4', ['label'], 'Korean 3 lines', [L(4, 0, 'l4', '결제 승인 결과를 주문 서비스에 다시 알려 주는 비동기 알림 처리기')]);
add('L5', [], 'near miss: Korean real 2 lines (repo estimate says 3)', [L(0, 1, 'l5', '주문 상태 변경 이벤트를 모아 묶어서 보내는 알림 서비스')]);
add('L6', ['label'], 'near miss: caps real 3 lines (repo estimate says 2)', [L(1, 1, 'l6', 'WAREHOUSE INVENTORY MOVEMENT WORKER')]);
add('L7', ['label'], 'one long code word is split mid-word', [L(2, 1, 'l7', 'OrderEventPublisherServiceImpl')]);
add('L8', [], 'near miss: 22-char word fits (repo estimate says split)', [L(3, 1, 'l8', 'NotificationDispatcher')]);

// ---- frame T: free text (origin 0,1400) ----
const T = (dx, dy, els) => els.map(e => ({ ...e, x: e.x + dx, y: e.y + dy, frameId: 'fT' }));
add('T1', [], 'Korean free text inside a plain box', T(40, 1460, [box('t1b', 0, 0), txt('t1t', 56, 19, '다시 시도 3회')]));
add('T1b', [], 'English free text inside a wide box', T(400, 1460, [box('t1c', 0, 0, { width: 320, height: 80 }), txt('t1u', 40, 29, 'retry <= 3, backoff 2s')]));
add('T2', ['text'], 'free text pokes 30px out of its box', T(900, 1460, [box('t2b', 0, 0), txt('t2t', 105, 19, 'Settlement batch')]));
add('T3', ['text'], 'free text runs 40px into a neighbour box', T(40, 1600, [box('t3b', 240, 0), txt('t3t', 155, 19, 'Settlement batch')]));
add('T4', [], 'near miss: Korean text ends 8px before a box (repo estimate overlaps 37px)', T(600, 1600, [txt('t4t', 0, 19, '재고 예약 확인 담당 서비스'), box('t4b', 177, 0)]));
add('T5', ['text'], 'near miss: caps text 24px into a box (repo estimate stops 12px short)', T(40, 1740, [txt('t5t', 0, 19, 'WAREHOUSE MOVEMENT WORKER'), box('t5b', 252, 0)]));
add('T6a', [], 'near miss: mono 14px ends 8px before a box (repo estimate overlaps 11px)', T(600, 1740, [txt('t6t', 0, 21, 'POST /orders -> 202 Accepted', { fontFamily: 'comic shanns', fontSize: 14 }), box('t6b', 224, 0)]));
add('T6b', ['text'], 'mono 14px runs 33px into a box', T(40, 1880, [txt('t6u', 0, 21, 'GET /stock/{sku}', { fontFamily: 'comic shanns', fontSize: 14 }), box('t6c', 90, 0)]));
add('T7', ['text'], 'two free texts overlap', T(500, 1880, [txt('t7a', 0, 19, '결제 결과 대기'), txt('t7b', 40, 29, 'timeout 30s')]));
add('T8', ['text'], 'free text on top of the box label', T(900, 1880, [box('t8b', 0, 0, { text: 'Order API' }), txt('t8t', 70, 20, 'v2 (beta)')]));
add('T9', [], 'near miss: mono line 11px under the box label', T(40, 2020, [box('t9b', 0, 0, { height: 100, text: 'Order API' }), txt('t9t', 30, 72, 'service · order-api', { fontFamily: 'comic shanns', fontSize: 14 })]));

// ---- small frames F (x >= 1700) ----
add('F1', ['frame'], 'user dragged a box 100px past the frame border', [
  { id: 'fF1', type: 'frame', x: 1700, y: 60, width: 400, height: 200, name: 'F1' },
  box('f1a', 1740, 100, { text: 'Order API', frameId: 'fF1' }), box('f1b', 1860, 160, { text: 'Dragged', frameId: 'fF1' })]);
add('F2', ['frame'], 'caps text: estimate ends 6px inside an explicit border, real text clipped', [
  { id: 'fF2', type: 'frame', x: 1700, y: 360, width: 286, height: 160, name: 'F2' },
  txt('f2t', 1740, 420, 'WAREHOUSE MOVEMENT WORKER', { frameId: 'fF2' })]);
add('F4', ['frame', 'label'], 'English 6-line label grows the box 40px past the frame bottom', [
  { id: 'fF4', type: 'frame', x: 1700, y: 620, width: 320, height: 180, name: 'F4' },
  box('f4b', 1740, 700, { text: E6, frameId: 'fF4' })]);
add('F5', [], 'near miss: caps text real end 8px inside the border', [
  { id: 'fF5', type: 'frame', x: 2200, y: 60, width: 311, height: 160, name: 'F5' },
  txt('f5t', 2240, 120, 'MEMORY WATERMARK WARNING', { frameId: 'fF5' })]);
add('F6', ['label'], 'near miss: Korean 4-line label grows to 9.6px above the frame bottom (repo estimate pokes out 4px)', [
  { id: 'fF6', type: 'frame', x: 2200, y: 360, width: 320, height: 186, name: 'F6' },
  box('f6b', 2240, 440, { text: K4, frameId: 'fF6' })]);

const groupFrames = [
  { id: 'fS', type: 'frame', x: 0, y: 0, width: 1700 - 60, height: 760, name: 'S shapes' },
  { id: 'fL', type: 'frame', x: 0, y: 900, width: 1640, height: 480, name: 'L labels' },
  { id: 'fT', type: 'frame', x: 0, y: 1400, width: 1300, height: 760, name: 'T free text' }
];

export const post = { f1b: { x: 1960 } }; // f1b right edge at 2160, frame right at 2100

export function fixtureElements() {
  const out = [...groupFrames];
  for (const c of cases) out.push(...c.els);
  return out;
}
export const fixtureCases = cases;
