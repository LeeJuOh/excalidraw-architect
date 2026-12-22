import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';

const style = { strokeColor: '#1e1e1e', strokeWidth: 1, roughness: 0 };
const store = '사용자 프로필\nPostgreSQL · AspNetUsers';
const claims = '카드 정보\nGET /connect/userinfo claims';
const drawing = [
  { ...style, id: 'users', type: 'rectangle', part: 'cylinder', x: 40, y: 190, width: 200, height: 80, label: { text: store } },
  { ...style, id: 'profile', type: 'rectangle', x: 420, y: 200, width: 200, height: 60, label: { text: 'ProfileService' } },
  { ...style, id: 'read', type: 'arrow', x: 0, y: 0, startElementId: 'users', endElementId: 'profile', label: { text: claims } }
];

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });

async function sync(page, request) {
  const synced = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await synced).ok()).toBeTruthy();
  const { elements } = await (await request.get('/api/elements')).json();
  return id => elements.find(el => el.type === 'text' && el.containerId === id);
}

// Evaluation 3: the agent widened a store so its second line fits. The tab kept
// the three lines it had wrapped for the narrow one, over the cylinder's rim.
for (const syncedFirst of [false, true]) {
  test(`a label is wrapped again for the size the agent gives its box or arrow ${syncedFirst ? 'after' : 'before'} the tab syncs`, async ({ page, request }) => {
    expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
    expect((await request.post('/api/elements/batch', { data: { elements: drawing.map(prepareElement) } })).ok()).toBeTruthy();
    const updated = new Set();
    page.on('websocket', ws => ws.on('framereceived', frame => {
      const { type, element } = JSON.parse(String(frame.payload));
      if (type === 'element_updated') updated.add(element.id);
    }));
    await page.goto('/');
    await expect(syncButton(page)).toBeEnabled();
    if (syncedFirst) {
      const narrow = await sync(page, request);
      expect(narrow('users').text.split('\n'), 'the store starts too narrow').toHaveLength(3);
      expect(narrow('read').text.split('\n').length, 'the arrow starts too short').toBeGreaterThan(2);
    }

    expect((await request.put('/api/elements/users', { data: { x: 0, width: 240 } })).ok()).toBeTruthy();
    expect((await request.put('/api/elements/profile', { data: { x: 700 } })).ok()).toBeTruthy();
    await expect.poll(() => ['users', 'read', 'profile'].every(id => updated.has(id))).toBe(true);
    await page.waitForTimeout(500);
    const wide = await sync(page, request);
    expect.soft(wide('users').text).toBe(store);
    expect.soft(wide('read').text).toBe(claims);
    expect(wide('users').x + wide('users').width / 2, 'the label stays centred').toBeCloseTo(120, 0);
  });
}
