import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';

// The legend the canvas server draws, in a real tab (task 07). The tab turns
// a box's label into a bound text and measures text before it syncs, which
// the WebSocket stand-in in scripts/check-legend.mjs does not.

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });

// The MCP process's side of a write: it sends the revisions it has seen.
function agent(request) {
  const seen = {};
  const remember = revisions => {
    for (const [frameId, revision] of Object.entries(revisions ?? {})) {
      if (revision > (seen[frameId] ?? 0)) seen[frameId] = revision;
    }
  };
  const write = async (method, url, data) => {
    const response = await request.fetch(url, { method, data: { ...data, baseRevisions: seen } });
    const body = await response.json();
    remember(body.revisions);
    return { status: response.status(), body };
  };
  return {
    draw: elements => write('POST', '/api/elements/batch', { elements: elements.map(prepareElement) }),
    update: (id, updates) => write('PUT', `/api/elements/${id}`, updates)
  };
}

async function serverScene(request) {
  const response = await request.get('/api/elements');
  expect(response.ok()).toBeTruthy();
  return response.json();
}

const legendOf = el => el.customData?.archdraw?.legendOf;
// The marks a drawing's legend lists, in its order.
const entries = (elements, frameId) => elements
  .filter(el => legendOf(el) === frameId && el.type === 'text' && !el.id.endsWith('~sample') && !el.isDeleted)
  .sort((a, b) => a.y - b.y || a.x - b.x)
  .map(el => el.id.slice(`${frameId}~legend~`.length));

// A NEW box sends a message async to a plain box.
const S = { strokeWidth: 1, fillStyle: 'solid', roughness: 1, backgroundColor: '#ffffff' };
const drawing = [
  { id: 'f', type: 'frame', name: 'Orders', x: 0, y: 0, width: 800, height: 300 },
  { id: 'orders', type: 'rectangle', x: 40, y: 120, width: 200, height: 60, frameId: 'f', strokeColor: '#2f9e44', text: '주문 알림 NEW\nservice · order-api', ...S },
  { id: 'billing', type: 'rectangle', x: 520, y: 120, width: 200, height: 60, frameId: 'f', strokeColor: '#1e1e1e', text: 'billing\nservice · billing', ...S },
  { id: 'paid', type: 'arrow', x: 0, y: 0, frameId: 'f', startElementId: 'orders', endElementId: 'billing', strokeColor: '#1e1e1e', strokeStyle: 'dashed', endArrowhead: 'arrow', text: '결제 알림\nasync · payment.paid', ...S }
];

let synced;
let legendMessages;

test.beforeEach(async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  synced = [];
  legendMessages = [];
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/api/elements/sync')) synced.push(r.postDataJSON());
  });
  // What the server tells the tab about legend elements.
  page.on('websocket', ws => ws.on('framereceived', frame => {
    const message = JSON.parse(frame.payload);
    const ids = [message.element?.id, message.elementId, ...(message.elements ?? []).map(el => el.id)];
    if (ids.some(id => typeof id === 'string' && id.includes('~legend'))) legendMessages.push(message.type);
  }));
});

async function openTab(page) {
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
}

async function syncNow(page) {
  const before = synced.length;
  await syncButton(page).click();
  await expect.poll(() => synced.length).toBeGreaterThan(before);
  return synced.at(-1);
}

test('after the tab syncs the drawing back untouched, the legend keeps both marks', async ({ page, request }) => {
  const me = agent(request);
  expect((await me.draw(drawing)).status).toBe(200);
  await openTab(page);
  const sent = await syncNow(page);

  // The tab sent its own form: labels as bound texts, the legend as it got it.
  expect(sent.elements.some(el => el.type === 'text' && el.containerId === 'orders')).toBeTruthy();
  expect(sent.elements.some(el => el.type === 'text' && el.containerId === 'paid')).toBeTruthy();
  expect(entries(sent.elements, 'f')).toEqual(['new', 'async']);
  for (const el of sent.elements.filter(el => legendOf(el) === 'f')) {
    expect(el.locked, `${el.id} stays locked in the tab`).toBe(true);
    expect(el.frameId).toBe('f');
  }
  await expect.poll(async () => entries((await serverScene(request)).elements, 'f')).toEqual(['new', 'async']);

  // The legend is not the user's change: the agent's next write is accepted.
  expect((await me.update('billing', { backgroundColor: '#e9ecef' })).status).toBe(200);
});

test('deleting one mark in the tab drops only its entry', async ({ page, request }) => {
  expect((await agent(request).draw(drawing)).status).toBe(200);
  await openTab(page);
  await syncNow(page);

  // Select the async arrow on its line, left of its label, and delete it.
  const origin = await page.locator('.excalidraw').boundingBox();
  await page.mouse.click(origin.x + 290, origin.y + 150);
  await page.keyboard.press('Delete');
  await expect.poll(() => synced.at(-1)?.elements.some(el => el.id === 'paid') ?? true, { timeout: 10000 }).toBe(false);

  await expect.poll(async () => entries((await serverScene(request)).elements, 'f')).toEqual(['new']);
  const elements = (await serverScene(request)).elements;
  expect(elements.some(el => el.id === 'orders'), 'the NEW box is still there').toBeTruthy();
  expect(elements.filter(el => el.id.startsWith('f~legend~async'))).toEqual([]);
  // The tab hears the entry go.
  await expect.poll(() => legendMessages.includes('element_deleted')).toBe(true);
});

test('a scene the tab syncs again unchanged gets no legend rewritten', async ({ page, request }) => {
  expect((await agent(request).draw(drawing)).status).toBe(200);
  await openTab(page);
  await syncNow(page);
  await page.waitForTimeout(300);
  const { revisions: before } = await serverScene(request);
  legendMessages.length = 0;

  const sent = await syncNow(page);
  expect(entries(sent.elements, 'f')).toEqual(['new', 'async']);
  await page.waitForTimeout(500);
  expect(legendMessages, 'the server sends no legend element').toEqual([]);
  const after = await serverScene(request);
  expect(after.revisions).toEqual(before);
  const rewritten = after.elements.filter(el => legendOf(el) && (el.source !== 'frontend_sync' || el.version !== 1));
  expect(rewritten.map(el => el.id), 'every legend element is as the tab sent it').toEqual([]);
});

test('the legend is under a diamond the tab grows and under a long arrow label', async ({ page, request }) => {
  const label = '1. 결제 완료 이벤트 전송 NEW\nasync · payment.completed\nretry 3x exponential\ntimeout 5000ms\nunknown: idempotency key\nno test: dlq path';
  expect((await agent(request).draw([
    { id: 'flow', type: 'frame', name: 'Flow', x: 0, y: 0, width: 600, height: 300 },
    { id: 'd', type: 'diamond', x: 100, y: 120, width: 200, height: 60, frameId: 'flow', strokeColor: '#1e1e1e', text: '결제 승인?\namount > 0\nno test: zero', ...S },
    { id: 'seq', type: 'frame', name: 'Seq', x: 700, y: 40, width: 700, height: 340 },
    { id: 'ar', type: 'arrow', x: 740, y: 200, points: [[0, 0], [320, 0]], frameId: 'seq', strokeStyle: 'dashed', strokeColor: '#1e1e1e', fontSize: 16, text: label }
  ])).status).toBe(200);
  await openTab(page);

  // The tab's first sync holds the legend the server drew before it had the
  // tab's sizes, and the diamond and the label as the tab lays them out.
  const sent = (await syncNow(page)).elements;
  const ruleY = (elements, frameId) => elements.find(el => el.id === `${frameId}~legend`).y;
  const diamond = sent.find(el => el.id === 'd');
  expect(diamond.height, 'the tab grew the diamond').toBeGreaterThan(60);
  expect(ruleY(sent, 'flow')).toBeGreaterThan(diamond.y + diamond.height);
  const arrowLabel = sent.find(el => el.type === 'text' && el.containerId === 'ar');
  expect(ruleY(sent, 'seq')).toBeGreaterThan(arrowLabel.y + arrowLabel.height);

  // The server, now with the tab's sizes, keeps the legend under them.
  await page.waitForTimeout(300);
  const stored = (await serverScene(request)).elements;
  expect(ruleY(stored, 'flow')).toBeGreaterThan(diamond.y + diamond.height);
  expect(ruleY(stored, 'seq')).toBeGreaterThan(arrowLabel.y + arrowLabel.height);
});

// Every server message makes the tab rebuild its scene, and each rebuild moves
// an arrow's label (a tab bug the server cannot fix). One fit's legend change
// goes out as one batch, plus one message per removed piece.
test('deleting a NEW box in the tab sends its legend change in one batch, and the pieces land where the server has them', async ({ page, request }) => {
  const box = (id, x, y, text, extra = {}) => ({ id, type: 'rectangle', x, y, width: 160, height: 50, frameId: 'f', strokeColor: '#1e1e1e', text, ...S, ...extra });
  expect((await agent(request).draw([
    { id: 'f', type: 'frame', name: 'Orders', x: 40, y: 40, width: 800, height: 320 },
    { id: 'info', type: 'text', x: 80, y: 70, frameId: 'f', fontSize: 14, text: '2026-12-06 · ed76dee · example: demo · proposed' },
    box('n', 80, 110, 'add NEW', { strokeColor: '#2f9e44' }),
    box('c', 280, 110, 'chg CHANGED', { strokeColor: '#1971c2' }),
    box('r', 480, 110, 'rm REMOVED', { strokeColor: '#e03131', strokeStyle: 'dashed', opacity: 60 }),
    box('a', 80, 220, 'order', { width: 180, height: 60 }),
    box('b', 560, 220, 'pay', { width: 180, height: 60 }),
    { id: 'ar', type: 'arrow', x: 0, y: 0, frameId: 'f', startElementId: 'a', endElementId: 'b', strokeStyle: 'dashed', strokeColor: '#1e1e1e', text: '결제 요청\nasync · pay.req' }
  ])).status).toBe(200);
  await openTab(page);
  await syncNow(page);
  await page.waitForTimeout(300);
  legendMessages.length = 0;

  const origin = await page.locator('.excalidraw').boundingBox();
  await page.mouse.click(origin.x + 160, origin.y + 135);
  await page.keyboard.press('Delete');
  await expect.poll(() => synced.at(-1)?.elements.some(el => el.id === 'n') ?? true, { timeout: 10000 }).toBe(false);
  await expect.poll(async () => entries((await serverScene(request)).elements, 'f')).toEqual(['changed', 'removed', 'async', 'example', 'proposed']);
  await page.waitForTimeout(600);
  console.log(`legend messages after one delete: ${legendMessages.length} (${legendMessages.join(', ')})`);
  expect(legendMessages).toEqual(['elements_batch_created', 'element_deleted', 'element_deleted']);

  // The tab merged the batch by id: each piece is where the server has it,
  // and the tab does not take the pieces for the user's change.
  const sent = await syncNow(page);
  const stored = new Map((await serverScene(request)).elements.map(el => [el.id, el]));
  const pieces = sent.elements.filter(el => legendOf(el) === 'f');
  expect(pieces.map(el => el.id).sort()).toEqual([...stored.values()].filter(el => legendOf(el) === 'f').map(el => el.id).sort());
  for (const el of pieces) expect([el.id, el.x, el.y]).toEqual([el.id, stored.get(el.id).x, stored.get(el.id).y]);
  expect((sent.userChangedIds ?? []).filter(id => id.includes('~legend'))).toEqual([]);
});

// Task 12C. The frame says what each fill means; the legend lists the fills
// the drawing uses. Badges and arrows carry colour on their border, fill or
// line, and their words stay black in the tab, which draws a label in its
// container's stroke unless the label names its own colour.
const INK = '#1e1e1e';
const badge = (id, x, y, width, text, strokeColor, backgroundColor) =>
  ({ id, type: 'rectangle', x, y, width, height: 30, frameId: 'p', text, fontSize: 14, strokeColor, backgroundColor, strokeWidth: 1, fillStyle: 'solid', roughness: 1 });
const payment = [
  { id: 'p', type: 'frame', name: '주문과 결제', x: 0, y: 0, width: 900, height: 360, colors: { '#dbe4ff': '주문', '#c3fae8': '결제' } },
  { id: 'order', type: 'rectangle', x: 40, y: 160, width: 200, height: 60, frameId: 'p', strokeColor: INK, text: '주문 API\nservice · order-api', ...S, backgroundColor: '#dbe4ff' },
  { id: 'pay', type: 'rectangle', x: 480, y: 160, width: 200, height: 60, frameId: 'p', strokeColor: INK, text: '결제 API\nservice · payment-api', ...S, backgroundColor: '#c3fae8' },
  badge('pay-changed', 480, 130, 92, 'CHANGED', '#1971c2', '#d0ebff'),
  badge('pay-risk', 608, 130, 72, 'RISK', '#e67700', '#fff3bf'),
  { id: 'req', type: 'arrow', x: 0, y: 0, frameId: 'p', startElementId: 'order', endElementId: 'pay', strokeColor: '#2f9e44', endArrowhead: 'arrow', text: '결제 요청 NEW\nPOST /payments', ...S },
  { id: 'back', type: 'arrow', x: 0, y: 0, frameId: 'p', startElementId: 'pay', endElementId: 'order', strokeColor: INK, endArrowhead: 'arrow', text: '결과\nwebhook', ...S }
];

test('in the tab, badge and arrow words are black and the fills keep their meaning', async ({ page, request }) => {
  const me = agent(request);
  expect((await me.draw(payment)).status).toBe(200);
  await openTab(page);
  const sent = (await syncNow(page)).elements;
  const words = id => sent.filter(el => el.type === 'text' && el.containerId === id && !el.isDeleted);
  for (const id of ['pay-changed', 'pay-risk', 'req', 'order']) {
    expect(words(id).map(el => el.strokeColor), `${id}: one label, black in the tab`).toEqual([INK]);
  }
  expect(sent.find(el => el.id === 'p').customData?.archdraw?.colors, 'the tab sends the meanings back').toEqual([['#dbe4ff', '주문'], ['#c3fae8', '결제']]);
  await expect.poll(async () => entries((await serverScene(request)).elements, 'p'))
    .toEqual(['fill-dbe4ff', 'fill-c3fae8', 'new', 'changed', 'risk']);

  // The agent marks the reply changed after the sync, the line first, then
  // its words: each time one black label.
  const backLabels = async () => (await syncNow(page)).elements
    .filter(el => el.type === 'text' && el.containerId === 'back' && !el.isDeleted)
    .map(el => [el.originalText, el.strokeColor]);
  expect((await me.update('back', { strokeColor: '#1971c2' })).status).toBe(200);
  await expect.poll(backLabels).toEqual([['결과\nwebhook', INK]]);
  expect((await me.update('back', { label: { text: '결과 CHANGED\nwebhook' } })).status).toBe(200);
  await expect.poll(backLabels).toEqual([['결과 CHANGED\nwebhook', INK]]);
  await expect.poll(async () => entries((await serverScene(request)).elements, 'p'))
    .toEqual(['fill-dbe4ff', 'fill-c3fae8', 'new', 'changed', 'risk']);

  // The agent changes what 결제 means; the tab gets the new words.
  expect((await me.update('p', { colors: { '#dbe4ff': '주문', '#c3fae8': '결제 영역' } })).status).toBe(200);
  await expect.poll(async () => (await syncNow(page)).elements.find(el => el.id === 'p~legend~fill-c3fae8')?.text).toBe('결제 영역');
});
