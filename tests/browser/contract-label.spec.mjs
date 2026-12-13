import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';
import { findLayoutProblems } from '../../dist/core/layout-check.js';

// A contract's number and its name stay on one line of an arrow label (task
// 12D). The tab wraps a label by its own measure, so the lengths the canvas
// guide gives for that rule are checked here, in a real tab.

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });

const LONG = 'payments.refund.settlement.completed.v2';
const box = (id, column, row) => ({ id, type: 'rectangle', x: column * 440 + 40, y: row * 260 + 160, width: 200, height: 60, strokeColor: '#1e1e1e', text: id });
const bound = (id, from, to, text) => ({ id, type: 'arrow', x: 0, y: 0, startElementId: from, endElementId: to, strokeStyle: 'dashed', strokeColor: '#1e1e1e', endArrowhead: 'arrow', text });
// A sequence message: an unbound arrow from one lifeline to another.
const message = (id, row, columns, text) => ({ id, type: 'arrow', x: 140, y: row * 260 + 190, points: [[0, 0], [columns * 440, 0]], strokeColor: '#1e1e1e', endArrowhead: 'arrow', text });

const scene = [
  box('a', 0, 0), box('b', 1, 0),
  bound('one-cell', 'a', 'b', `정산 완료 발행\nasync\n⑥ ${LONG}`),
  box('c', 0, 1), box('d', 2, 1),
  bound('two-columns', 'c', 'd', `정산 완료 발행\nasync · at-least-once\n⑥ ${LONG}`),
  box('e', 0, 5), box('f', 1, 5),
  { ...bound('pair-one-cell', 'e', 'f', '주문 확인 뒤 환불 저장\n① order_items · ② refund_logs\nunknown: 호출 여부'), strokeStyle: 'solid' },
  box('g', 0, 6), box('h', 2, 6),
  { ...bound('pair-two-columns', 'g', 'h', '주문 확인 뒤 환불 저장\n① order_items · ② refund_logs\nunknown: 호출 여부'), strokeStyle: 'solid' },
  message('one-line', 2, 1, '5. 결제 완료 발행\nasync · ② payment.paid'),
  message('split', 3, 1, '5. 승인 발행\nasync\n② payments.transaction.authorized.v2'),
  message('lifeline-further', 4, 2, `6. 정산 완료 발행\nasync · at-least-once\n④ ${LONG}\nunknown: 재시도 횟수`)
];

test('the tab keeps a contract number and its name on one line at the lengths the guide gives', async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: scene.map(prepareElement) } })).status()).toBe(200);
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const completed = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await completed).ok()).toBeTruthy();

  const { elements } = await (await request.get('/api/elements')).json();
  // An arrow's label as the tab wrapped it: one entry per line on the screen.
  const lines = arrowId => String(elements.find(el => el.type === 'text' && el.containerId === arrowId).text).split('\n');

  // System structure. A 39-letter name is longer than one cell shows, so it
  // breaks there; two columns apart it stays whole behind its number.
  expect(lines('one-cell'), 'one cell apart the long name is broken').not.toContain(`⑥ ${LONG}`);
  expect(lines('two-columns')).toEqual(['정산 완료 발행', 'async · at-least-once', `⑥ ${LONG}`]);
  // Two contracts and a mark share three lines only where line 2 has room:
  // one cell apart the second number loses its name and the label grows.
  expect(lines('pair-one-cell')).not.toContain('① order_items · ② refund_logs');
  expect(lines('pair-two-columns')).toEqual(['주문 확인 뒤 환불 저장', '① order_items · ② refund_logs', 'unknown: 호출 여부']);

  // Sequence. Between neighbouring lifelines a short contract shares line 2
  // with `async`, and a 34-letter lowercase name has a line of its own. (The
  // next test shows where a name stops fitting.)
  expect(lines('one-line')).toEqual(['5. 결제 완료 발행', 'async · ② payment.paid']);
  expect(lines('split')).toEqual(['5. 승인 발행', 'async', '② payments.transaction.authorized.v2']);
  // With the receiving lifeline one column further, a 39-letter name keeps
  // its number under a property word and above a fourth line.
  expect(lines('lifeline-further')).toEqual(['6. 정산 완료 발행', 'async · at-least-once', `④ ${LONG}`, 'unknown: 재시도 횟수']);
});

async function drawAndSync(page, request, elements) {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  const written = await request.post('/api/elements/batch', { data: { elements: elements.map(prepareElement) } });
  expect(written.status()).toBe(200);
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const completed = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await completed).ok()).toBeTruthy();
  const synced = (await (await request.get('/api/elements')).json()).elements;
  // What the write reported, and the whole check over what the tab synced
  // back, where the sizes and line breaks are the tab's.
  return { reported: (await written.json()).layoutProblems ?? [], afterSync: findLayoutProblems(synced), elements: synced };
}

// Names as code has them: dotted lowercase, lowercase full of the wide
// letters m and w, capital snake case, mixed case, Korean.
const NAMES = {
  lowercase: 'payments.refund.settlement.completed.v2.partner.ledger.entries',
  wideLowercase: 'maximum_drawdown_window_summary_sent_warm_memory_mmap_worker_window',
  capitals: 'REFUND_MANAGEMENT_PAYMENT_SETTLEMENT_COMPLETED_EVENT_V2',
  mixedCase: 'WarehouseMovementSummaryWindowMemberWorkflowMapperEvent',
  korean: '결제취소요청상세처리이력변경알림정산완료환불접수주문요약영수증'
};
// The guide's table under Arrows: how long a name fits behind its number.
// A name in mixed case counts as capitals.
const TABLE = {
  oneCell: { lowercase: 12, capitals: 9, korean: 8 },
  twoColumns: { lowercase: 45, capitals: 36, korean: 30 },
  lifelines: { lowercase: 30, capitals: 24, korean: 20 }
};
const COLUMN = { lowercase: 'lowercase', wideLowercase: 'lowercase', capitals: 'capitals', mixedCase: 'capitals', korean: 'korean' };
const FITS = Object.fromEntries(Object.entries(TABLE).map(([arrow, row]) =>
  [arrow, Object.fromEntries(Object.keys(NAMES).map(letters => [letters, row[COLUMN[letters]]]))]));

test('a name of the length the guide gives for an arrow stays whole behind its number', async ({ page, request }) => {
  const scene = [];
  const expected = new Map();
  let row = 0;
  for (const letters of Object.keys(NAMES)) {
    const name = arrow => `② ${NAMES[letters].slice(0, FITS[arrow][letters])}`;
    const y = row++ * 260 + 160;
    const pair = (arrow, x, columns) => {
      const [from, to, id] = [`${arrow}-${letters}-a`, `${arrow}-${letters}-b`, `${arrow}-${letters}`];
      scene.push({ id: from, type: 'rectangle', x, y, width: 200, height: 60, text: 'a' }, { id: to, type: 'rectangle', x: x + columns * 440, y, width: 200, height: 60, text: 'b' },
        { id, type: 'arrow', x: 0, y: 0, startElementId: from, endElementId: to, strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: `저장\n${name(arrow)}` });
      expected.set(id, ['저장', name(arrow)]);
    };
    pair('oneCell', 40, 1);
    pair('twoColumns', 1000, 2);
    // Down a column the same length holds as across one cell.
    const top = { id: `column-${letters}-a`, type: 'rectangle', x: 3600 + row * 300, y: 160, width: 200, height: 60, text: 'a' };
    scene.push(top, { ...top, id: `column-${letters}-b`, y: 420, text: 'b' },
      { id: `column-${letters}`, type: 'arrow', x: 0, y: 0, startElementId: top.id, endElementId: `column-${letters}-b`, strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: `저장\n${name('oneCell')}` });
    expected.set(`column-${letters}`, ['저장', name('oneCell')]);
    // A sequence message, the name on a line of its own and then sharing
    // line 2 with `async`, 8 letters shorter.
    const alone = name('lifelines');
    const shared = `async · ② ${NAMES[letters].slice(0, FITS.lifelines[letters] - 8)}`;
    scene.push({ id: `split-${letters}`, type: 'arrow', x: 2400, y, points: [[0, 0], [440, 0]], strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: `3. 발행\nasync\n${alone}` },
      { id: `shared-${letters}`, type: 'arrow', x: 3000, y, points: [[0, 0], [440, 0]], strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: `3. 발행\n${shared}` });
    expected.set(`split-${letters}`, ['3. 발행', 'async', alone]);
    expected.set(`shared-${letters}`, ['3. 발행', shared]);
  }
  const { reported, afterSync, elements } = await drawAndSync(page, request, scene);
  expect(reported, 'the write reports no label that hides its line').toEqual([]);
  expect(afterSync, 'nor does the whole check over what the tab laid out').toEqual([]);
  for (const [arrowId, lines] of expected) {
    const label = elements.find(el => el.type === 'text' && el.containerId === arrowId);
    expect(String(label.text).split('\n'), arrowId).toEqual(lines);
    // The line the arrow shows on each side of the label, by the label size
    // the tab measured: an arrowhead and half as much again, as the server
    // asks, beside the 5 px the label masks.
    const arrow = elements.find(el => el.id === arrowId);
    const [dx, dy] = arrow.points.at(-1);
    const shown = (Math.abs(dx) >= Math.abs(dy) ? Math.abs(dx) - label.width : Math.abs(dy) - label.height) / 2 - 5;
    expect(shown, `${arrowId} shows ${shown.toFixed(1)} px of line beside its label`).toBeGreaterThanOrEqual(35.24);
  }
});

// The table is a limit, not a habit: a name twice as long does not fit the
// same arrow. The tab breaks it away from its number, or the server reports
// that the label hides the line.
test('a name twice as long as the guide gives does not fit the same arrow', async ({ page, request }) => {
  const scene = [];
  const tooLong = new Map();
  let row = 0;
  for (const letters of Object.keys(NAMES)) {
    const name = arrow => `② ${(NAMES[letters] + NAMES[letters]).slice(0, FITS[arrow][letters] * 2)}`;
    const y = row++ * 260 + 160;
    const pair = (arrow, x, columns) => {
      const [from, to, id] = [`${arrow}-${letters}-a`, `${arrow}-${letters}-b`, `${arrow}-${letters}`];
      scene.push({ id: from, type: 'rectangle', x, y, width: 200, height: 60, text: 'a' }, { id: to, type: 'rectangle', x: x + columns * 440, y, width: 200, height: 60, text: 'b' },
        { id, type: 'arrow', x: 0, y: 0, startElementId: from, endElementId: to, strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: `저장\n${name(arrow)}` });
      tooLong.set(id, name(arrow));
    };
    pair('oneCell', 40, 1);
    pair('twoColumns', 1000, 2);
    scene.push({ id: `lifelines-${letters}`, type: 'arrow', x: 2400, y, points: [[0, 0], [440, 0]], strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: `3. 발행\nasync\n${name('lifelines')}` });
    tooLong.set(`lifelines-${letters}`, name('lifelines'));
  }
  const { afterSync, elements } = await drawAndSync(page, request, scene);
  const hidden = new Set(afterSync.filter(p => p.kind === 'arrow_label_hides_line').map(p => p.arrowId));
  for (const [arrowId, line] of tooLong) {
    const label = elements.find(el => el.type === 'text' && el.containerId === arrowId);
    const whole = String(label.text).split('\n').includes(line);
    expect(!whole || hidden.has(arrowId), `${arrowId}: "${line}" neither broke nor hid its line`).toBe(true);
  }
});

test('a card of the width the guide gives keeps its kind clear of the longest name it holds', async ({ page, request }) => {
  const MONO = { fontFamily: 'comic shanns', fontSize: 14, strokeColor: '#1e1e1e' };
  const nameX = 40 + 8;
  // [card width, letters, a Korean letter counts as two]
  const cases = [[300, 24, 'lowercase'], [460, 45, 'lowercase'], [620, 65, 'lowercase'], [300, 24, 'capitals'], [300, 12, 'korean'], [460, 22, 'korean'], [620, 32, 'korean']];
  const scene = cases.flatMap(([width, letters, kind], i) => {
    const y = i * 60;
    const name = (NAMES[kind] + NAMES[kind]).slice(0, letters);
    return [
      { id: `card${i}`, type: 'rectangle', x: 40, y, width, height: 36, backgroundColor: '#f1f3f5', strokeColor: '#1e1e1e', groupIds: [`g${i}`] },
      { id: `name${i}`, type: 'text', x: nameX, y: y + 9, text: `⑥ ${name}`, groupIds: [`g${i}`], ...MONO },
      // The longest kind word the guide allows: 8 letters.
      { id: `kind${i}`, type: 'text', x: 40 + width - 72, y: y + 9, text: 'endpoint', groupIds: [`g${i}`], ...MONO }
    ];
  });
  // The longest kind word in Korean: 4 letters.
  scene.push({ id: 'cardK', type: 'rectangle', x: 40, y: 600, width: 300, height: 36, backgroundColor: '#f1f3f5', strokeColor: '#1e1e1e', groupIds: ['gK'] },
    { id: 'kindK', type: 'text', x: 40 + 300 - 72, y: 609, text: '메시지큐', groupIds: ['gK'], ...MONO });
  // The guide's field-card band example: `POST /payments  PaymentRequest` is
  // 30 letters with its type summary, so 300 overlaps `API` and 460 clears it.
  for (const [id, y, width] of [['Summary300', 660, 300], ['Summary460', 720, 460]]) {
    scene.push(
      { id: `card${id}`, type: 'rectangle', x: 40, y, width, height: 36, backgroundColor: '#f1f3f5', strokeColor: '#1e1e1e', groupIds: [`g${id}`] },
      { id: `name${id}`, type: 'text', x: nameX, y: y + 9, text: '① POST /payments  PaymentRequest', groupIds: [`g${id}`], ...MONO },
      { id: `kind${id}`, type: 'text', x: 40 + width - 72, y: y + 9, text: 'API', groupIds: [`g${id}`], ...MONO }
    );
  }
  const { elements } = await drawAndSync(page, request, scene);
  const korean = elements.find(el => el.id === 'kindK');
  expect(korean.x + korean.width, 'a Korean kind word stays inside the card').toBeLessThanOrEqual(40 + 300 - 8);
  const gap = id => {
    const name = elements.find(el => el.id === `name${id}`);
    const word = elements.find(el => el.id === `kind${id}`);
    return { gap: word.x - (name.x + name.width), right: word.x + word.width };
  };
  expect(gap('Summary300').gap, 'a 300 card overlaps the guide type-summary example').toBeLessThan(0);
  expect(gap('Summary460').gap, 'a 460 card clears the guide type-summary example').toBeGreaterThanOrEqual(8);
  expect(gap('Summary460').right, 'API stays inside the 460 card').toBeLessThanOrEqual(40 + 460 - 8);
  cases.forEach(([width, letters, kind], i) => {
    const name = elements.find(el => el.id === `name${i}`);
    const word = elements.find(el => el.id === `kind${i}`);
    expect(name.x - 40, 'the number stays inside the card').toBeGreaterThanOrEqual(8);
    expect(word.x - (name.x + name.width), `${letters} ${kind} letters on a ${width} card`).toBeGreaterThanOrEqual(8);
    expect(word.x + word.width, 'the kind stays inside the card').toBeLessThanOrEqual(40 + width - 8);
  });
});
