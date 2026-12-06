import { test, expect } from '@playwright/test';

// Cylinder and queue parts in a real tab: the user resizes them with the
// handle, draws an arrow to the cylinder, duplicates and deletes it. Every
// check reads the scene the tab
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
  { id: 'q', type: 'rectangle', x: 440, y: 560, width: 200, height: 60, label: { text: 'order-events\nqueue · Kafka', fontSize: 16 }, ...S, customData: { archdraw: { part: 'queue' } } },
];

const lineBox = line => {
  const xs = line.points.map(p => line.x + p[0]), ys = line.points.map(p => line.y + p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
const capHeight = line => {
  const ys = line.points.slice(0, 33).map(p => p[1]);
  return Math.max(...ys) - Math.min(...ys);
};

const lineOf = (elements, body) => {
  const own = elements.filter(e => e.customData?.archdraw?.decorationOf === body.id);
  expect(own, `lines of ${body.id}`).toHaveLength(1);
  expect(own[0].locked).toBe(true);
  return own[0];
};

// Every cylinder body has one line right under it that fills its box with a
// 16px cap, and no line is left without its body.
function cylinders(elements) {
  const bodies = elements.filter(e => e.customData?.archdraw?.part === 'cylinder');
  for (const body of bodies) {
    const line = lineOf(elements, body);
    const box = lineBox(line);
    for (const [a, b] of [[box.x, body.x], [box.y, body.y], [box.w, body.width], [box.h, body.height], [capHeight(line), 16]]) {
      expect(a).toBeCloseTo(b, 1);
    }
    expect(elements.indexOf(line), 'a cylinder line sits right under its body, below the label').toBe(elements.indexOf(body) - 1);
  }
  const parts = new Set(elements.filter(e => e.customData?.archdraw?.part).map(e => e.id));
  expect(elements.every(e => !e.customData?.archdraw?.decorationOf || parts.has(e.customData.archdraw.decorationOf))).toBeTruthy();
  return bodies;
}

// A queue body has three bars 22px wide, 12px in from its right edge, as tall
// as the body, drawn over the body's fill.
function queueBars(elements, id) {
  const body = elements.find(e => e.id === id);
  const line = lineOf(elements, body);
  const box = lineBox(line);
  for (const [a, b] of [[box.w, 22], [box.x + box.w, body.x + body.width - 12], [box.y, body.y], [box.h, body.height]]) {
    expect(a).toBeCloseTo(b, 1);
  }
  expect(elements.indexOf(line)).toBeGreaterThan(elements.indexOf(body));
  return body;
}

const labelOf = (elements, id) => elements.find(e => e.type === 'text' && e.containerId === id);

// Each part's line is right under a cylinder body or right over a queue body.
// Only the body's own label may sit between: Excalidraw draws a label right
// after its container, wherever the label is in the scene.
function linesBesideBodies(elements) {
  const live = elements.filter(e => !e.isDeleted);
  const bodies = live.filter(e => e.customData?.archdraw?.part);
  for (const body of bodies) {
    const below = body.customData.archdraw.part === 'cylinder';
    const step = below ? -1 : 1;
    let i = live.indexOf(body) + step;
    while (live[i]?.containerId === body.id) i += step;
    expect(live[i]?.id, `the line right ${below ? 'under' : 'over'} ${body.id}`).toBe(`${body.id}~deco`);
  }
  return bodies;
}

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

  // The queue: width and height change by different amounts, the bars stay
  // 22px wide at the right edge and the label keeps its size.
  const queueCentre = at(540, 590);
  await page.mouse.click(origin.x + 1000, origin.y + 700);
  await page.mouse.click(queueCentre.x, queueCentre.y);
  const queueHandle = at(648, 628);
  await page.mouse.move(queueHandle.x, queueHandle.y);
  await page.mouse.down();
  await page.mouse.move(queueHandle.x + 120, queueHandle.y + 80, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => tabScene().find(e => e.id === 'q')?.width ?? 0).toBeGreaterThan(280);
  const queue = queueBars(tabScene(), 'q');
  expect(queue.width - 200).toBeCloseTo(120, -1);
  expect(queue.height - 60).toBeCloseTo(80, -1);
  expect(labelOf(tabScene(), 'q').fontSize).toBe(fontSize);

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
  expect(tabScene().filter(e => e.customData?.archdraw?.decorationOf).map(e => e.id).sort()).toEqual(['db~deco', 'q~deco']);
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

test('the user sends the cylinder to the back and brings the queue to the front: each line stays beside its body', async ({ page, request }) => {
  const origin = await page.locator('.excalidraw').boundingBox();
  const at = (x, y) => ({ x: origin.x + x, y: origin.y + y });
  const before = synced.length;
  const db = at(500, 240), q = at(540, 590);
  await page.mouse.click(db.x, db.y, { button: 'right' });
  await page.getByText('Send to back').first().click();
  await page.mouse.click(q.x, q.y, { button: 'right' });
  await page.getByText('Bring to front').first().click();
  await expect.poll(() => synced.length).toBeGreaterThan(before);
  await page.waitForTimeout(2000);
  const elements = tabScene();
  const index = id => elements.findIndex(e => e.id === id);
  expect(index('db'), 'the cylinder went to the back').toBeLessThan(index('api'));
  expect(index('q'), 'the queue came to the front').toBeGreaterThan(index('w'));
  linesBesideBodies(elements);
  cylinders(elements);
  linesBesideBodies(await serverScene(request));
});

test('the user duplicates the cylinder and the queue by Alt-drag and the queue by Ctrl+D: each line stays beside its body', async ({ page, request }) => {
  const origin = await page.locator('.excalidraw').boundingBox();
  const at = (x, y) => ({ x: origin.x + x, y: origin.y + y });
  const altDrag = async (from, dx) => {
    const start = at(from.x, from.y);
    await page.mouse.move(start.x, start.y);
    await page.keyboard.down('Alt');
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(start.x + (dx * i) / 10, start.y);
    await page.mouse.up();
    await page.keyboard.up('Alt');
  };
  await altDrag({ x: 500, y: 240 }, 320);
  await altDrag({ x: 540, y: 590 }, 320);
  await page.keyboard.press('ControlOrMeta+d');
  await expect.poll(() => tabScene().filter(e => e.customData?.archdraw?.part).length).toBe(5);
  await page.waitForTimeout(2000);
  expect(linesBesideBodies(tabScene())).toHaveLength(5);
  cylinders(tabScene());
  expect(linesBesideBodies(await serverScene(request))).toHaveLength(5);
});

// What the tab holds, read from a Sync the server never gets: the request is
// caught and aborted, so the store stays as it was.
async function peekTab(page) {
  let caught;
  const abort = async route => {
    caught = route.request().postDataJSON().elements;
    await route.abort();
  };
  await page.route('**/api/elements/sync', abort);
  await syncButton(page).click();
  await expect.poll(() => caught !== undefined).toBeTruthy();
  await page.unroute('**/api/elements/sync', abort);
  return caught;
}

// The tab wraps a long label and grows the body. With no input from the user,
// the line it draws, and so its PNG export, fits the grown body.
test('the agent draws a cylinder and a queue with long labels: the tab fits their lines to the grown bodies', async ({ page, request }) => {
  const long = 'orders database: primary PostgreSQL cluster with read replicas in three regions and a standby in a fourth';
  const parts = [
    { id: 'longdb', type: 'rectangle', x: 760, y: 200, width: 200, height: 80, label: { text: long, fontSize: 16 }, ...S, customData: { archdraw: { part: 'cylinder' } } },
    { id: 'longq', type: 'rectangle', x: 760, y: 420, width: 200, height: 60, label: { text: long, fontSize: 16 }, ...S, customData: { archdraw: { part: 'queue' } } }
  ];
  expect((await request.post('/api/elements/batch', { data: { elements: parts } })).ok()).toBeTruthy();
  await expect.poll(async () => (await peekTab(page)).find(e => e.id === 'longq~deco') !== undefined).toBeTruthy();
  await page.waitForTimeout(500);
  const elements = await peekTab(page);
  expect(elements.find(e => e.id === 'longdb').height, 'the tab grew the cylinder').toBeGreaterThan(80);
  expect(elements.find(e => e.id === 'longq').height, 'the tab grew the queue').toBeGreaterThan(60);
  cylinders(elements);
  queueBars(elements, 'longq');
  linesBesideBodies(elements);
});

// The server makes a line for a body the tab already shows. The tab puts it
// right under the body, not on top of the drawing.
test('a line the server makes for a body the tab already shows goes right under the body', async ({ page, request }) => {
  expect((await peekTab(page)).find(e => e.id === 'db~deco')).toBeTruthy();
  expect((await request.delete('/api/elements/db~deco')).ok()).toBeTruthy();
  const billing = { id: 'billing', type: 'rectangle', x: 40, y: 450, width: 200, height: 80, label: { text: 'billing', fontSize: 16 }, ...S, customData: { archdraw: { part: 'cylinder' } } };
  expect((await request.post('/api/elements/batch', { data: { elements: [billing] } })).ok()).toBeTruthy();
  await expect.poll(async () => (await peekTab(page)).find(e => e.id === 'billing~deco') !== undefined).toBeTruthy();
  await page.waitForTimeout(500);
  const elements = await peekTab(page);
  expect(linesBesideBodies(elements).map(e => e.id).sort()).toEqual(['billing', 'db', 'q']);
  cylinders(elements);
});

// A filled cylinder takes arrows and clicks inside it, as a filled box does.
// The fill that makes it solid in the tab stays out of the store.
test('the user draws arrows into and out of a filled cylinder and selects it by its inside', async ({ page, request }) => {
  const raw = { id: 'raw', type: 'rectangle', x: 760, y: 360, width: 240, height: 110, ...S, strokeColor: '#1971c2', backgroundColor: '#a5d8ff', customData: { archdraw: { part: 'cylinder' } } };
  expect((await request.post('/api/elements/batch', { data: { elements: [raw] } })).ok()).toBeTruthy();
  await expect.poll(async () => (await peekTab(page)).find(e => e.id === 'raw~deco') !== undefined).toBeTruthy();
  const origin = await page.locator('.excalidraw').boundingBox();
  const at = (x, y) => ({ x: origin.x + x, y: origin.y + y });
  const empty = at(1150, 800);
  const inside = at(880, 415);
  await page.mouse.click(empty.x, empty.y);
  await page.mouse.click(inside.x, inside.y);
  await expect.poll(() => page.getByRole('region', { name: 'Selected shape actions' }).count(), 'the inside click selects').toBeGreaterThan(0);
  await page.mouse.click(empty.x, empty.y);
  const arrow = async (from, to) => {
    await page.keyboard.press('a');
    const a = at(from[0], from[1]), b = at(to[0], to[1]);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await page.keyboard.press('Escape');
  };
  await arrow([700, 300], [820, 415]);
  await arrow([940, 415], [1100, 300]);
  await expect.poll(() => tabScene().filter(e => e.type === 'arrow').length).toBe(3);
  const drawn = tabScene().filter(e => e.type === 'arrow' && e.id !== 'w');
  expect(drawn.map(a => [a.startBinding?.elementId ?? null, a.endBinding?.elementId ?? null]).sort())
    .toEqual([[null, 'raw'], ['raw', null]]);
  const stored = (await serverScene(request)).filter(e => e.customData?.archdraw?.part === 'cylinder');
  expect(stored.map(e => e.backgroundColor)).toEqual(['transparent', 'transparent']);
});

test('a filled cylinder shows the Fill controls, and the fill style the user picks reaches its line', async ({ page, request }) => {
  const origin = await page.locator('.excalidraw').boundingBox();
  const centre = { x: origin.x + 500, y: origin.y + 240 };
  await page.mouse.click(centre.x, centre.y);
  const panel = page.getByRole('region', { name: 'Selected shape actions' });
  await expect(panel.getByText('Fill', { exact: true })).toBeVisible();
  await panel.getByTitle(/Hachure/i).click();
  await expect.poll(async () => (await serverScene(request)).find(e => e.id === 'db~deco').fillStyle).toBe('hachure');
  const body = (await serverScene(request)).find(e => e.id === 'db');
  expect([body.backgroundColor, body.customData.archdraw.backgroundColor]).toEqual(['transparent', '#ffffff']);
  cylinders(await serverScene(request));
});

// --- second review ----------------------------------------------------------

const BODY_HIT_FILL = 'rgba(255, 255, 255, 0)';
const plain = (id, x, more = {}) => ({ id, type: 'rectangle', x, y: 300, width: 100, height: 60, ...S, ...more });
const partT = kind => ({
  id: 't', type: 'rectangle', x: 320, y: 120, width: 200, height: kind === 'queue' ? 60 : 80, label: { text: 'T', fontSize: 16 }, ...S,
  ...(kind ? { customData: { archdraw: { part: kind } } } : {}),
});

async function openWith(page, request, elements) {
  await page.goto('about:blank');
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  expect((await request.post('/api/elements/batch', { data: { elements } })).ok()).toBeTruthy();
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  await page.waitForTimeout(250);
}

async function layerAction(page, x, y, name) {
  const origin = await page.locator('canvas.interactive').boundingBox();
  await page.mouse.click(origin.x + x, origin.y + y, { button: 'right' });
  await page.getByText(name, { exact: true }).first().click();
  await page.waitForTimeout(150);
}

const orderOf = async page => (await peekTab(page)).filter(e => e.type !== 'text' && !e.isDeleted).map(e => e.id);

// A line the tab moves beside its body takes a new place in the order, so
// Undo and Redo put the body back where a plain box would go.
test('the user changes a part\'s layer and undoes it: the order is as before, and Redo is as after', async ({ page, request }) => {
  test.setTimeout(120000);
  const lineFirst = { cylinder: ['t~deco', 't'], queue: ['t', 't~deco'] };
  const undo = [
    ['cylinder', 'Send to back', true],
    ['cylinder', 'Send to back', false],
    ['queue', 'Send to back', true],
    ['queue', 'Send backward', true],
  ];
  for (const [kind, action, withC] of undo) {
    await openWith(page, request, [plain('a', 40), plain('b', 180), partT(kind), ...(withC ? [plain('c', 560)] : [])]);
    await layerAction(page, 420, 150, action);
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.waitForTimeout(150);
    expect(await orderOf(page), `${kind}, ${action}, Undo`).toEqual(['a', 'b', ...lineFirst[kind], ...(withC ? ['c'] : [])]);
  }
  const redo = [['cylinder', 'Bring to front'], ['queue', 'Bring to front'], ['cylinder', 'Bring forward']];
  for (const [kind, action] of redo) {
    await openWith(page, request, [plain('a', 40), plain('b', 180), partT(kind), plain('c', 560)]);
    await layerAction(page, 420, 150, action);
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.waitForTimeout(150);
    await page.getByRole('button', { name: 'Redo' }).click();
    await page.waitForTimeout(150);
    expect(await orderOf(page), `${kind}, ${action}, Undo, Redo`).toEqual(['a', 'b', 'c', ...lineFirst[kind]]);
  }
});

// A part's line belongs to the groups of its body, so a group moves, copies
// and undoes as one.
test('the user moves and copies a group that holds a cylinder: its line stays in the group beside the body', async ({ page, request }) => {
  await openWith(page, request, [
    { id: 'b', type: 'rectangle', x: 340, y: 120, width: 120, height: 80, ...S, groupIds: ['g1'] },
    { id: 'gdb', type: 'rectangle', x: 480, y: 120, width: 200, height: 80, ...S, customData: { archdraw: { part: 'cylinder' } }, groupIds: ['g1'] },
    plain('c', 420, { y: 240, width: 160, height: 80 }),
    plain('d', 740, { y: 120, width: 120, height: 80 }),
  ]);
  const snap = async () => (await peekTab(page)).filter(e => !e.isDeleted).map(e => `${e.id}:${(e.groupIds ?? []).join()}`);
  const group = ['b:g1', 'gdb~deco:g1', 'gdb:g1'];
  expect(await snap()).toEqual([...group, 'c:', 'd:']);
  await layerAction(page, 380, 160, 'Bring to front');
  expect(await snap(), 'to front').toEqual(['c:', 'd:', ...group]);
  await layerAction(page, 380, 160, 'Send to back');
  expect(await snap(), 'to back').toEqual([...group, 'c:', 'd:']);
  await layerAction(page, 380, 160, 'Bring forward');
  expect(await snap(), 'forward').toEqual(['c:', ...group, 'd:']);
  const origin = await page.locator('canvas.interactive').boundingBox();
  await page.mouse.click(origin.x + 380, origin.y + 160);
  await page.keyboard.press('ControlOrMeta+d');
  await page.waitForTimeout(250);
  const copied = await peekTab(page);
  expect(linesBesideBodies(copied)).toHaveLength(2);
  for (const body of copied.filter(e => e.customData?.archdraw?.part)) {
    expect(copied.find(e => e.id === `${body.id}~deco`).groupIds, `the line of ${body.id}`).toEqual(body.groupIds);
  }
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.waitForTimeout(250);
  expect(await snap(), 'the copy undone').toEqual(['c:', ...group, 'd:']);
});

// The fill that makes a filled cylinder's inside clickable is the tab's own.
test('a filled cylinder\'s SVG export does not carry the tab-only fill', async ({ page, request }) => {
  expect((await peekTab(page)).find(e => e.id === 'db').backgroundColor, 'the tab-only fill is not sent').toBe('transparent');
  const response = await request.post('/api/export/image', { data: { format: 'svg' }, timeout: 40000 });
  expect(response.ok(), await response.text()).toBeTruthy();
  const svg = (await response.json()).data;
  expect(svg).toContain('<svg');
  expect(svg.replace(/\s/g, '')).not.toContain(BODY_HIT_FILL.replace(/\s/g, ''));
});

// A fill with zero alpha paints nothing, so the cylinder is hollow: a click
// inside it selects nothing, as on a transparent box.
test('a cylinder filled with a zero-alpha colour is hollow in the tab', async ({ page, request }) => {
  for (const [i, color] of ['#00000000', '#fff0'].entries()) {
    const id = `hex${i}`;
    await openWith(page, request, [{ id, type: 'rectangle', x: 300, y: 200, width: 240, height: 100, ...S, strokeColor: '#1971c2', backgroundColor: color, customData: { archdraw: { part: 'cylinder' } } }]);
    const origin = await page.locator('canvas.interactive').boundingBox();
    await page.mouse.click(origin.x + 420, origin.y + 250);
    await page.waitForTimeout(200);
    expect(await page.getByRole('region', { name: 'Selected shape actions' }).count(), `${color}: a click inside`).toBe(0);
  }
});
