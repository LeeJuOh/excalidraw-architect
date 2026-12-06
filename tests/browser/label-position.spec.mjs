import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';

// The tab rebuilds its whole scene for every server message. A text it
// already laid out must keep its place through each rebuild and each reload,
// or what the tab syncs and exports moves while the canvas looks right.

// The export waits out the server's 3 s window for other tabs to answer.
test.setTimeout(60000);

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });

const S = { strokeWidth: 1, fillStyle: 'solid', roughness: 1, backgroundColor: '#ffffff' };
const scene = [
  { id: 'f', type: 'frame', name: 'Orders', x: 100, y: 100, width: 800, height: 400 },
  { id: 'title', type: 'text', x: 500, y: 130, text: 'Order flow', fontSize: 20, textAlign: 'center', frameId: 'f' },
  { id: 'orders', type: 'rectangle', x: 140, y: 220, width: 200, height: 60, frameId: 'f', strokeColor: '#1e1e1e', text: 'orders\nservice · order-api', ...S },
  { id: 'billing', type: 'rectangle', x: 620, y: 220, width: 200, height: 60, frameId: 'f', strokeColor: '#1e1e1e', text: 'billing\nservice · billing', ...S },
  { id: 'paid', type: 'arrow', x: 0, y: 0, frameId: 'f', startElementId: 'orders', endElementId: 'billing', strokeColor: '#1e1e1e', endArrowhead: 'arrow', text: '결제 요청\nPOST /payments', ...S },
  { id: 'note', type: 'text', x: 140, y: 400, text: 'note 0', fontSize: 16, frameId: 'f' }
];

async function serverScene(request) {
  const response = await request.get('/api/elements');
  expect(response.ok()).toBeTruthy();
  return (await response.json()).elements;
}

async function sync(page, request) {
  await expect(syncButton(page)).toBeEnabled();
  const completed = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await completed).ok()).toBeTruthy();
  return serverScene(request);
}

// The arrow's label, the box's label and the centred free text.
function texts(elements) {
  const label = containerId => elements.find(el => el.type === 'text' && el.containerId === containerId);
  return { arrowLabel: label('paid'), boxLabel: label('orders'), centredText: elements.find(el => el.id === 'title') };
}

function expectInPlace(step, start, now) {
  for (const [name, was] of Object.entries(start)) {
    const is = now[name];
    const moved = `(${(is.x - was.x).toFixed(1)}, ${(is.y - was.y).toFixed(1)})`;
    console.log(`${step}: ${name} moved by ${moved}; half its size is (${(was.width / 2).toFixed(1)}, ${(was.height / 2).toFixed(1)})`);
    expect.soft(Math.abs(is.x - was.x) + Math.abs(is.y - was.y), `${step}: ${name} moved by ${moved}`).toBeLessThan(1);
  }
}

test('agent writes to another element and a reload do not move the labels and texts the tab laid out', async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: scene.map(prepareElement) } })).status()).toBe(200);
  const updates = [];
  page.on('websocket', ws => ws.on('framereceived', frame => {
    if (JSON.parse(String(frame.payload)).type === 'element_updated') updates.push(frame);
  }));
  await page.goto('/');
  const start = texts(await sync(page, request));

  for (let i = 1; i <= 3; i++) {
    expect((await request.fetch('/api/elements/note', { method: 'PUT', data: { text: `note ${i}` } })).status()).toBe(200);
    await expect.poll(() => updates.length).toBe(i);
  }
  await page.waitForTimeout(500);
  const afterWrites = await sync(page, request);
  // The tab applied every write before it synced.
  expect(afterWrites.find(el => el.id === 'note').text).toBe('note 3');
  expectInPlace('three agent writes to the note, then sync', start, texts(afterWrites));

  await page.reload();
  expectInPlace('reload, then sync', start, texts(await sync(page, request)));

  const response = await request.post('/api/export/image', { data: { format: 'svg', frame: 'Orders' }, timeout: 40000 });
  expect(response.ok(), await response.text()).toBeTruthy();
  const svg = (await response.json()).data;
  expect(svg).toContain('POST /payments');
  expect(svg).toContain('Order flow');
});

test('the agent rewrites the arrow label and the centred text: the tab measures each again around the same centre', async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: scene.map(prepareElement) } })).status()).toBe(200);
  const updates = [];
  page.on('websocket', ws => ws.on('framereceived', frame => {
    if (JSON.parse(String(frame.payload)).type === 'element_updated') updates.push(frame);
  }));
  await page.goto('/');
  const start = texts(await sync(page, request));

  const rewrites = { arrowLabel: '결제 요청\nPOST /payments/{id}/capture', centredText: 'Order flow, with a longer title' };
  for (const [name, text] of Object.entries(rewrites)) {
    expect((await request.fetch(`/api/elements/${start[name].id}`, { method: 'PUT', data: { text } })).status()).toBe(200);
  }
  await expect.poll(() => updates.length).toBe(2);
  await page.waitForTimeout(500);
  const now = texts(await sync(page, request));

  for (const [name, text] of Object.entries(rewrites)) {
    const was = start[name];
    const is = now[name];
    expect(is.text).toBe(text);
    expect(is.width, `${name} is measured again`).toBeGreaterThan(was.width + 1);
    const moved = { x: is.x + is.width / 2 - (was.x + was.width / 2), y: is.y + is.height / 2 - (was.y + was.height / 2) };
    console.log(`${name}: width ${was.width.toFixed(1)} -> ${is.width.toFixed(1)}; centre moved by (${moved.x.toFixed(1)}, ${moved.y.toFixed(1)})`);
    expect.soft(Math.abs(moved.x) + Math.abs(moved.y), `${name}'s centre moved by (${moved.x.toFixed(1)}, ${moved.y.toFixed(1)})`).toBeLessThan(1);
  }
});
