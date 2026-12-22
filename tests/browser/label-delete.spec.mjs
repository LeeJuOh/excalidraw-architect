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
