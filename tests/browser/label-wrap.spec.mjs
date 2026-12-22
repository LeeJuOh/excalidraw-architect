import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';

const style = { strokeColor: '#1e1e1e', strokeWidth: 1, roughness: 0 };
const store = '사용자 프로필\nPostgreSQL · AspNetUsers';
const claims = '카드 정보\nGET /connect/userinfo claims';
const drawing = [
  { ...style, id: 'users', type: 'rectangle', part: 'cylinder', x: 40, y: 190, width: 200, height: 80, text: store },
  { ...style, id: 'profile', type: 'rectangle', x: 420, y: 200, width: 200, height: 60, text: 'ProfileService' },
  { ...style, id: 'read', type: 'arrow', x: 0, y: 0, startElementId: 'users', endElementId: 'profile', text: claims }
];

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });

async function sync(page, request) {
  const synced = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await synced).ok()).toBeTruthy();
  const { elements } = await (await request.get('/api/elements')).json();
  return id => elements.find(el => el.type === 'text' && el.containerId === id);
}

async function open(page, request) {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: drawing.map(prepareElement) } })).ok()).toBeTruthy();
  const updated = new Set();
  page.on('websocket', ws => ws.on('framereceived', frame => {
    const { type, element } = JSON.parse(String(frame.payload));
    if (type === 'element_updated') updated.add(element.id);
  }));
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  return async (id, data, reaches) => {
    expect((await request.put(`/api/elements/${id}`, { data })).ok()).toBeTruthy();
    await expect.poll(() => updated.has(reaches)).toBe(true);
    await page.waitForTimeout(500);
  };
}

// Evaluation 3: the agent widened a store so its second line fits. The tab kept
// the three lines it had wrapped for the narrow one, over the cylinder's rim.
for (const syncedFirst of [false, true]) {
  test(`the agent widens a store ${syncedFirst ? 'after' : 'before'} the tab syncs: its label is wrapped for the new width`, async ({ page, request }) => {
    const update = await open(page, request);
    if (syncedFirst) expect((await sync(page, request))('users').text.split('\n')).toHaveLength(3);
    await update('users', { x: 0, width: 240 }, 'users');
    const label = (await sync(page, request))('users');
    expect(label.text).toBe(store);
    expect(label.x + label.width / 2, 'the label stays centred').toBeCloseTo(120, 0);
  });
}

test('the agent moves a box away: the label of the longer arrow is wrapped for its new length', async ({ page, request }) => {
  const update = await open(page, request);
  await update('profile', { x: 700 }, 'read');
  expect((await sync(page, request))('read').text).toBe(claims);
});

// A client may send a label back with new words and the originalText it read.
// The words shown must stay the new ones.
test('a label whose words are newer than its originalText keeps them when the agent widens its box', async ({ page, request }) => {
  const update = await open(page, request);
  const label = (await sync(page, request))('users');
  const words = '회원 정보\nPostgreSQL · AspNetUsers';
  await update(label.id, { text: words, originalText: label.originalText }, label.id);
  await update('users', { width: 240 }, 'users');
  expect((await sync(page, request))('users').text).toBe(words);
});

// The tab grows a box for a long label, so the server's box is another size
// each time it names the box.
test('the agent shortens the label of a box the tab had grown: the box shows the new words', async ({ page, request }) => {
  const update = await open(page, request);
  await update('profile', { label: { text: '구매자 결제수단 확인\nhandler · ValidateOrAddBuyer…' } }, 'profile');
  await update('profile', { label: { text: '구매자 결제수단 확인\nValidateOrAddBuyer…' } }, 'profile');
  expect((await sync(page, request))('profile').text).toBe('구매자 결제수단 확인\nValidateOrAddBuyer…');
});
