import { test, expect } from '@playwright/test';

// A cylinder part in a real tab: the user resizes it with the handle, draws an
// arrow to it, duplicates and deletes it. Every check reads the scene the tab
// sends in its sync. The server fits parts again on sync, so its store would
// look right even if the tab drew the part wrong.

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });

async function serverScene(request) {
  const response = await request.get('/api/elements');
  expect(response.ok()).toBeTruthy();
  return (await response.json()).elements;
}

const S = { strokeWidth: 1, fillStyle: 'solid', strokeColor: '#1e1e1e', backgroundColor: '#ffffff' };
const scene = [
  { id: 'api', type: 'rectangle', x: 40, y: 210, width: 200, height: 60, label: { text: 'order-api', fontSize: 16 }, ...S },
  { id: 'db', type: 'rectangle', x: 400, y: 200, width: 200, height: 80, label: { text: 'orders\nDB · PostgreSQL', fontSize: 16 }, ...S, customData: { archdraw: { part: 'cylinder' } } },
  { id: 'billing', type: 'rectangle', x: 40, y: 450, width: 200, height: 60, label: { text: 'billing', fontSize: 16 }, ...S },
  { id: 'w', type: 'arrow', x: 0, y: 0, start: { id: 'api' }, end: { id: 'db' }, endArrowhead: 'arrow', ...S },
];

const lineBox = line => {
  const xs = line.points.map(p => line.x + p[0]), ys = line.points.map(p => line.y + p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
const capHeight = line => {
  const ys = line.points.slice(0, 33).map(p => p[1]);
  return Math.max(...ys) - Math.min(...ys);
};

// Every cylinder body has one line that fills its box with a 16px cap.
function cylinders(elements) {
  const bodies = elements.filter(e => e.customData?.archdraw?.part === 'cylinder');
  const lines = elements.filter(e => e.customData?.archdraw?.decorationOf);
  for (const body of bodies) {
    const own = lines.filter(l => l.customData.archdraw.decorationOf === body.id);
    expect(own, `lines of ${body.id}`).toHaveLength(1);
    const box = lineBox(own[0]);
    for (const [a, b] of [[box.x, body.x], [box.y, body.y], [box.w, body.width], [box.h, body.height], [capHeight(own[0]), 16]]) {
      expect(a).toBeCloseTo(b, 1);
    }
    expect(own[0].locked).toBe(true);
  }
  expect(lines.every(l => bodies.some(b => b.id === l.customData.archdraw.decorationOf))).toBeTruthy();
  return bodies;
}

const labelOf = (elements, id) => elements.find(e => e.type === 'text' && e.containerId === id);

let synced;
const tabScene = () => synced.at(-1) ?? [];

test.beforeEach(async ({ page, request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements: scene } })).ok()).toBeTruthy();
  synced = [];
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/api/elements/sync')) synced.push(r.postDataJSON().elements);
  });
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
});

test('resizing, an arrow, duplicate and delete keep the cylinder whole', async ({ page, request }) => {
  const origin = await page.locator('.excalidraw').boundingBox();
  const at = (x, y) => ({ x: origin.x + x, y: origin.y + y });
  const fontSize = labelOf(await serverScene(request), 'db')?.fontSize ?? 16;

  // Select the body by its label, then drag the bottom-right handle by a
  // different amount in each direction.
  const centre = at(500, 240);
  await page.mouse.click(centre.x, centre.y);
  const handle = at(608, 288);
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x + 160, handle.y + 100, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => tabScene().find(e => e.id === 'db')?.width ?? 0).toBeGreaterThan(300);
  let elements = tabScene();
  const body = elements.find(e => e.id === 'db');
  expect(body.width - 200).toBeCloseTo(160, -1);
  expect(body.height - 80).toBeCloseTo(100, -1);
  cylinders(elements);
  expect(labelOf(elements, 'db').fontSize).toBe(fontSize);

  // The user draws an arrow from billing to just outside the cylinder's edge.
  await page.mouse.click(origin.x + 1000, origin.y + 700);
  await page.keyboard.press('a');
  const from = at(260, 480);
  const to = at(body.x - 6, body.y + body.height / 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await expect.poll(() => tabScene().filter(e => e.type === 'arrow').length).toBe(2);
  elements = tabScene();
  for (const arrow of elements.filter(e => e.type === 'arrow')) {
    expect(arrow.endBinding?.elementId, `${arrow.id} ends on the body`).toBe('db');
  }

  // Duplicate the body; the copy gets its own line. Then delete the copy.
  await page.keyboard.press('v');
  await page.mouse.click(centre.x + 80, centre.y + 50);
  await page.keyboard.press('ControlOrMeta+d');
  await expect.poll(() => cylinders(tabScene()).length).toBe(2);
  await page.keyboard.press('Delete');
  await expect.poll(() => cylinders(tabScene()).length).toBe(1);
  expect(tabScene().filter(e => e.customData?.archdraw?.decorationOf)).toHaveLength(1);
  cylinders(await serverScene(request));
});

test('an agent resize with the tab open fits the line without a tab sync', async ({ page, request }) => {
  // A click makes the tab eligible to autosync; let that first sync settle.
  await page.mouse.click(1000, 800);
  await page.waitForTimeout(2500);
  const before = synced.length;
  expect((await request.put('/api/elements/db', { data: { width: 320, height: 160 } })).ok()).toBeTruthy();
  await page.waitForTimeout(2500); // past the 1200 ms autosync debounce
  expect(synced.length).toBe(before);

  // What the tab now holds is the server's fitted line.
  await syncButton(page).click();
  await expect.poll(() => synced.length).toBe(before + 1);
  expect(tabScene().find(e => e.id === 'db')).toMatchObject({ width: 320, height: 160 });
  cylinders(tabScene());
});
