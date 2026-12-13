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

  // System structure. One cell shows about 18 letters on a line, so the long
  // name breaks there; two columns apart it stays whole behind its number.
  expect(lines('one-cell'), 'one cell apart the long name is broken').not.toContain(`⑥ ${LONG}`);
  expect(lines('two-columns')).toEqual(['정산 완료 발행', 'async · at-least-once', `⑥ ${LONG}`]);

  // Sequence. Between neighbouring lifelines a short contract shares line 2
  // with `async`, and a 34-letter name fits a line of its own.
  expect(lines('one-line')).toEqual(['5. 결제 완료 발행', 'async · ② payment.paid']);
  expect(lines('split')).toEqual(['5. 승인 발행', 'async', '② payments.transaction.authorized.v2']);
  // With the receiving lifeline one column further, a 39-letter name keeps
  // its number under a property word and above a fourth line.
  expect(lines('lifeline-further')).toEqual(['6. 정산 완료 발행', 'async · at-least-once', `④ ${LONG}`, 'unknown: 재시도 횟수']);
});
