import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';

const style = { strokeColor: '#1e1e1e', strokeWidth: 1, roughness: 0 };
const box = (id, x, y) => ({ ...style, id, type: 'rectangle', x, y, width: 200, height: 60, label: { text: id } });
const drawing = [
  box('users', 40, 200), box('profile', 480, 200), box('orders', 480, 460),
  { ...style, id: 'read', type: 'arrow', x: 0, y: 0, startElementId: 'users', endElementId: 'profile', label: { text: '카드 정보 읽기\n카드 번호, CVV' } },
  { ...style, id: 'place', type: 'arrow', x: 0, y: 0, startElementId: 'users', endElementId: 'orders', label: { text: '주문' } },
  { ...style, id: 'retry', type: 'arrow', x: 680, y: 220, points: [[0, 0], [80, 0], [80, 40], [0, 40]], label: { text: '재시도' } },
  { id: 'note', type: 'text', x: 40, y: 600, text: 'note 0', fontSize: 16 }
];
const arrows = ['read', 'place', 'retry'];

async function points(request) {
  const { elements } = await (await request.get('/api/elements')).json();
  return Object.fromEntries(arrows.map(id => {
    const { x, y, points } = elements.find(el => el.id === id);
    return [id, points.map(p => [x + p[0], y + p[1]])];
  }));
}

// Evaluation 3: every server message pulled both ends of every arrow in by
// half a pixel. After some 90 messages the line hid behind its label.
test('agent writes to another element and a reload leave every arrow as long as the server drew it', async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: drawing.map(prepareElement) } })).ok()).toBeTruthy();
  const drawn = await points(request);
  let updates = 0;
  page.on('websocket', ws => ws.on('framereceived', frame => {
    if (JSON.parse(String(frame.payload)).type === 'element_updated') updates += 1;
  }));
  const syncButton = page.getByRole('button', { name: 'Sync to Backend', exact: true });
  const expectAsDrawn = async step => {
    await expect(syncButton).toBeEnabled();
    const synced = page.waitForResponse(r => r.url().endsWith('/api/elements/sync'));
    await syncButton.click();
    expect((await synced).ok()).toBeTruthy();
    const now = await points(request);
    for (const id of arrows) {
      const off = Math.max(...drawn[id].map((p, i) => Math.hypot(p[0] - now[id][i][0], p[1] - now[id][i][1])));
      expect.soft(off, `${step}: ${id} is ${off.toFixed(1)} px off`).toBeLessThan(0.1);
    }
  };

  await page.goto('/');
  await expect(syncButton).toBeEnabled();
  for (let i = 1; i <= 40; i++) {
    expect((await request.put('/api/elements/note', { data: { text: `note ${i}` } })).ok()).toBeTruthy();
  }
  await expect.poll(() => updates).toBe(40);
  await page.waitForTimeout(500);
  await expectAsDrawn('40 agent writes to the note');
  await page.reload();
  await expectAsDrawn('reload');
});
