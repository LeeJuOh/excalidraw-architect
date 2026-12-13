import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';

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
  return { reported: (await written.json()).layoutProblems ?? [], elements: (await (await request.get('/api/elements')).json()).elements };
}

// Names as code has them: dotted lowercase, capital snake case, Korean.
const NAMES = {
  lowercase: 'payments.refund.settlement.completed.v2.partner.ledger.entries',
  capitals: 'REFUND_MANAGEMENT_PAYMENT_SETTLEMENT_COMPLETED_EVENT_V2',
  korean: '결제취소요청상세처리이력변경알림정산완료환불접수주문요약영수증'
};
// The guide's table under Arrows: how long a name fits behind its number.
const FITS = {
  oneCell: { lowercase: 15, capitals: 11, korean: 9 },
  twoColumns: { lowercase: 55, capitals: 40, korean: 30 },
  lifelines: { lowercase: 36, capitals: 28, korean: 20 }
};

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
    // A sequence message, the name on a line of its own and then sharing
    // line 2 with `async`, 8 letters shorter.
    const alone = name('lifelines');
    const shared = `async · ② ${NAMES[letters].slice(0, FITS.lifelines[letters] - 8)}`;
    scene.push({ id: `split-${letters}`, type: 'arrow', x: 2400, y, points: [[0, 0], [440, 0]], strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: `3. 발행\nasync\n${alone}` },
      { id: `shared-${letters}`, type: 'arrow', x: 3000, y, points: [[0, 0], [440, 0]], strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: `3. 발행\n${shared}` });
    expected.set(`split-${letters}`, ['3. 발행', 'async', alone]);
    expected.set(`shared-${letters}`, ['3. 발행', shared]);
  }
  const { reported, elements } = await drawAndSync(page, request, scene);
  expect(reported, 'the server reports no label that hides its line').toEqual([]);
  for (const [arrowId, lines] of expected) {
    const label = elements.find(el => el.type === 'text' && el.containerId === arrowId);
    expect(String(label.text).split('\n'), arrowId).toEqual(lines);
  }
});

// The table is a limit, not a habit: a name half as long again does not fit
// the same arrow. The tab breaks it away from its number, or the server
// reports that the label hides the line.
test('a name half as long again as the guide gives does not fit the same arrow', async ({ page, request }) => {
  const scene = [];
  const tooLong = new Map();
  let row = 0;
  for (const letters of Object.keys(NAMES)) {
    const name = arrow => `② ${(NAMES[letters] + NAMES[letters]).slice(0, Math.ceil(FITS[arrow][letters] * 1.5))}`;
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
  const { reported, elements } = await drawAndSync(page, request, scene);
  const hidden = new Set(reported.filter(p => p.kind === 'arrow_label_hides_line').map(p => p.arrowId));
  for (const [arrowId, line] of tooLong) {
    const label = elements.find(el => el.type === 'text' && el.containerId === arrowId);
    const whole = String(label.text).split('\n').includes(line);
    expect(!whole || hidden.has(arrowId), `${arrowId}: "${line}" neither broke nor hid its line`).toBe(true);
  }
});

test('a card of the width the guide gives keeps its kind clear of the longest name it holds', async ({ page, request }) => {
  const MONO = { fontFamily: 'comic shanns', fontSize: 14, strokeColor: '#1e1e1e' };
  // [card width, letters, a Korean letter counts as two]
  const cases = [[300, 24, 'lowercase'], [460, 45, 'lowercase'], [620, 65, 'lowercase'], [300, 24, 'capitals'], [300, 12, 'korean'], [460, 22, 'korean'], [620, 32, 'korean']];
  const scene = cases.flatMap(([width, letters, kind], i) => {
    const y = i * 60;
    const name = (NAMES[kind] + NAMES[kind]).slice(0, letters);
    return [
      { id: `card${i}`, type: 'rectangle', x: 40, y, width, height: 36, backgroundColor: '#f1f3f5', strokeColor: '#1e1e1e', groupIds: [`g${i}`] },
      { id: `name${i}`, type: 'text', x: 52, y: y + 9, text: `⑥ ${name}`, groupIds: [`g${i}`], ...MONO },
      { id: `kind${i}`, type: 'text', x: 40 + width - 72, y: y + 9, text: 'topic', groupIds: [`g${i}`], ...MONO }
    ];
  });
  const { elements } = await drawAndSync(page, request, scene);
  cases.forEach(([width, letters, kind], i) => {
    const name = elements.find(el => el.id === `name${i}`);
    const word = elements.find(el => el.id === `kind${i}`);
    expect(word.x - (name.x + name.width), `${letters} ${kind} letters on a ${width} card`).toBeGreaterThanOrEqual(8);
    expect(word.x + word.width, 'the kind stays inside the card').toBeLessThanOrEqual(40 + width - 8);
  });
});
