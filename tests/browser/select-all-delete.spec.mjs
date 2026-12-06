import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';

// The user selects a whole drawing in the tab and presses Delete. Excalidraw
// removes the frame and keeps its boxes and arrow selected for a second
// Delete. The tab must keep syncing, and no element may name the gone frame.

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });
const warning = page => page.getByRole('alert').filter({ hasText: 'Sync is paused' });
const EMPTY_SPOT = { x: 950, y: 750 };

const S = { strokeWidth: 1, fillStyle: 'solid', roughness: 1, backgroundColor: '#ffffff' };
const scene = [
  { id: 'f', type: 'frame', name: 'Orders', x: 100, y: 100, width: 800, height: 300 },
  { id: 'orders', type: 'rectangle', x: 140, y: 220, width: 200, height: 60, frameId: 'f', strokeColor: '#1e1e1e', text: 'orders\nservice · order-api', ...S },
  { id: 'billing', type: 'rectangle', x: 620, y: 220, width: 200, height: 60, frameId: 'f', strokeColor: '#1e1e1e', text: 'billing\nservice · billing', ...S },
  { id: 'paid', type: 'arrow', x: 0, y: 0, frameId: 'f', startElementId: 'orders', endElementId: 'billing', strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: '결제 알림\nPOST /paid', ...S }
];

async function serverScene(request) {
  const response = await request.get('/api/elements');
  expect(response.ok()).toBeTruthy();
  return (await response.json()).elements;
}

const describe = elements => elements.map(el => `${el.id}(${el.type}, frameId ${el.frameId ?? null})`).join(', ');

function expectNoMissingFrame(step, elements) {
  const frames = new Set(elements.filter(el => el.type === 'frame').map(el => el.id));
  const orphans = elements.filter(el => el.frameId && !frames.has(el.frameId));
  expect.soft(describe(orphans), `${step}: elements that name a frame the server does not hold`).toBe('');
}

test('the user selects all and presses Delete, then the agent draws a new box: the tab keeps syncing', async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: scene.map(prepareElement) } })).status()).toBe(200);
  const created = [];
  page.on('websocket', ws => ws.on('framereceived', frame => {
    if (JSON.parse(String(frame.payload)).type === 'element_created') created.push(frame);
  }));
  const errors = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();

  const autosync = page.waitForRequest(r => r.url().endsWith('/api/elements/sync') && r.method() === 'POST');
  await page.mouse.click(EMPTY_SPOT.x, EMPTY_SPOT.y);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  const sent = (await autosync).postDataJSON().elements;
  console.log(`the tab syncs after Delete: ${describe(sent)}`);
  await expect.poll(async () => (await serverScene(request)).length).toBe(sent.length);
  const afterDelete = await serverScene(request);
  console.log(`the server holds after Delete: ${describe(afterDelete)}`);
  expectNoMissingFrame('after Delete', afterDelete);

  const drawn = await request.post('/api/elements', { data: prepareElement({ id: 'later', type: 'rectangle', x: 300, y: 500, width: 200, height: 60, text: 'later', ...S }) });
  expect(drawn.status()).toBe(200);
  await expect.poll(() => created.length).toBe(1);
  await page.waitForTimeout(500);
  for (const error of errors) console.log(`tab console error: ${error.slice(0, 200)}`);

  await expect(warning(page)).toHaveCount(0);
  await expect(syncButton(page)).toBeEnabled();
  const completed = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await completed).ok()).toBeTruthy();
  const afterWrite = await serverScene(request);
  console.log(`the server holds after the agent's box and a sync: ${describe(afterWrite)}`);
  expect(afterWrite.some(el => el.id === 'later')).toBe(true);
  expectNoMissingFrame('after the agent\'s box and a sync', afterWrite);
});

test('the user selects all, presses Delete, then Undo: the frame comes back holding its boxes and arrow', async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: scene.map(prepareElement) } })).status()).toBe(200);
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const nextSync = () => page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');

  await page.mouse.click(EMPTY_SPOT.x, EMPTY_SPOT.y);
  let synced = nextSync();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  expect((await synced).ok()).toBeTruthy();
  synced = nextSync();
  await page.keyboard.press('ControlOrMeta+z');
  expect((await synced).ok()).toBeTruthy();

  const restored = await serverScene(request);
  console.log(`the server holds after Undo: ${describe(restored)}`);
  for (const id of ['orders', 'billing', 'paid']) expect(restored.find(el => el.id === id)?.frameId, id).toBe('f');
  expect(restored.filter(el => el.type === 'text' && el.containerId)).toHaveLength(3);
  await expect(warning(page)).toHaveCount(0);
});

// A server message between the Delete and the Undo rebuilds the tab's scene
// outside its undo history.
test('the user selects all, presses Delete, the agent draws a new box, then Undo: the frame comes back holding its boxes and arrow', async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: scene.map(prepareElement) } })).status()).toBe(200);
  const created = [];
  page.on('websocket', ws => ws.on('framereceived', frame => {
    if (JSON.parse(String(frame.payload)).type === 'element_created') created.push(frame);
  }));
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const nextSync = () => page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');

  await page.mouse.click(EMPTY_SPOT.x, EMPTY_SPOT.y);
  let synced = nextSync();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  expect((await synced).ok()).toBeTruthy();
  const drawn = await request.post('/api/elements', { data: prepareElement({ id: 'later', type: 'rectangle', x: 300, y: 500, width: 200, height: 60, text: 'later', ...S }) });
  expect(drawn.status()).toBe(200);
  await expect.poll(() => created.length).toBe(1);
  await page.waitForTimeout(500);
  synced = nextSync();
  await page.keyboard.press('ControlOrMeta+z');
  expect((await synced).ok()).toBeTruthy();

  const restored = await serverScene(request);
  console.log(`the server holds after Undo: ${describe(restored)}`);
  for (const id of ['orders', 'billing', 'paid']) expect.soft(restored.find(el => el.id === id)?.frameId ?? null, `${id} is back in the frame`).toBe('f');
  expect(restored.find(el => el.id === 'later')?.frameId ?? null, 'the agent\'s box stays outside the frame').toBe(null);
  await expect(warning(page)).toHaveCount(0);
});
