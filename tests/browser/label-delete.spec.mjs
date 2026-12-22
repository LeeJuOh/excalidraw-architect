import { test, expect } from '@playwright/test';

const style = { strokeColor: '#1e1e1e', strokeWidth: 1, roughness: 0 };
const box = (id, x, text) => ({ ...style, id, type: 'rectangle', x, y: 200, width: 200, height: 60, label: { text } });
const arrow = text => ({ ...style, id: 'pay', type: 'arrow', x: 300, y: 230, startElementId: 'order', endElementId: 'card', label: { text } });

const words = async request => (await (await request.get('/api/elements')).json()).elements
  .filter(el => el.type === 'text').map(el => el.originalText ?? el.text).sort();

// Evaluations 1 and 2: the agent deleted arrows and drew them again, and the
// old labels stayed under the new ones.
test('an arrow drawn again after a delete shows only its new label', async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  const elements = [box('order', 80, '주문'), box('card', 640, '결제'), arrow('결제 요청')];
  expect((await request.post('/api/elements/batch', { data: { elements } })).ok()).toBeTruthy();
  await page.goto('/');
  const sync = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  await expect(sync).toBeEnabled();
  await sync.click();
  await expect.poll(() => words(request)).toEqual(['결제', '결제 요청', '주문'].sort());

  expect((await request.delete('/api/elements/pay')).ok()).toBeTruthy();
  expect(await words(request)).toEqual(['결제', '주문'].sort());
  expect((await request.post('/api/elements/batch', { data: { elements: [arrow('승인 요청')] } })).ok()).toBeTruthy();
  await page.waitForTimeout(1500);
  await sync.click();
  await expect.poll(() => words(request)).toEqual(['결제', '승인 요청', '주문'].sort());
});

// Evaluation 3: the user had not touched the drawing, so the tab had synced
// none of its labels and the server could not name them when it deleted their
// boxes.
const drawing = [
  { id: 'old', type: 'frame', name: 'Old', x: 40, y: 140, width: 900, height: 200 },
  ...[box('order', 80, '주문'), box('card', 640, '결제'), arrow('결제 요청')].map(el => ({ ...el, frameId: 'old' }))
];
for (const { name, deleted, left } of [
  { name: 'a drawing', deleted: 'old', left: ['새 주문'] },
  { name: 'a box', deleted: 'card', left: ['결제 요청', '새 주문', '주문'] },
  { name: 'an arrow', deleted: 'pay', left: ['결제', '새 주문', '주문'] }
]) {
  test(`${name} the agent deletes before the tab syncs takes its labels off the canvas`, async ({ page, request }) => {
    expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
    const received = [];
    page.on('websocket', ws => ws.on('framereceived', frame => received.push(JSON.parse(String(frame.payload)))));
    await page.goto('/');
    const sync = page.getByRole('button', { name: 'Sync to Backend', exact: true });
    await expect(sync).toBeEnabled();
    expect((await request.post('/api/elements/batch', { data: { elements: drawing } })).ok()).toBeTruthy();
    expect((await request.delete(`/api/elements/${deleted}`)).ok()).toBeTruthy();
    expect((await request.post('/api/elements/batch', { data: { elements: [{ ...box('again', 80, '새 주문'), y: 600 }] } })).ok()).toBeTruthy();
    await expect.poll(() => received.some(m => m.element?.id === 'again')).toBe(true);
    await page.waitForTimeout(500);

    const synced = page.waitForResponse(r => r.url().endsWith('/api/elements/sync'));
    await sync.click();
    expect((await synced).ok()).toBeTruthy();
    expect(await words(request)).toEqual(left.sort());
  });
}
