import { test, expect } from '@playwright/test';
import { prepareElement, prepareElementUpdate } from '../../dist/core/normalize.js';

// PR 04 in a real tab: the canvas refuses an agent's write to a drawing the
// user changed in the browser, and only then. Each case draws what the tab
// turns into a different form by itself, then the user only clicks empty
// canvas. The next write to that drawing must still be accepted.

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });
const EMPTY_SPOT = { x: 850, y: 650 };
// Longer than the tab's 1200 ms autosync debounce.
const AUTOSYNC_WAIT_MS = 2000;

// The MCP process's side of a write: it sends the revisions it has seen and
// remembers the ones every read of whole drawings and every write return.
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
    async read() {
      const body = await (await request.get('/api/elements')).json();
      remember(body.revisions);
      return body.elements;
    },
    draw: elements => write('POST', '/api/elements/batch', { elements: elements.map(prepareElement) }),
    update: (id, updates, type = 'rectangle') => write('PUT', `/api/elements/${id}`, prepareElementUpdate(id, updates, type)),
    remove: id => write('DELETE', `/api/elements/${id}`, {}),
    // duplicate_elements: a copy of the stored element, sent as a copy batch.
    async duplicate(id) {
      const original = (await (await request.get(`/api/elements/${id}`)).json()).element;
      const { createdAt, updatedAt, version, syncedAt, source, syncTimestamp, ...rest } = original;
      return write('POST', '/api/elements/batch', {
        elements: [{ ...rest, id: `${id}-copy`, x: original.x + 20, y: original.y + 20, version: 1 }],
        copy: true
      });
    }
  };
}

async function expectAccepted(written) {
  expect(written.status, JSON.stringify(written.body)).toBe(200);
}

async function openTab(page) {
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
}

// The user clicks empty canvas and waits past the autosync debounce.
async function clickEmptyCanvas(page) {
  await page.waitForTimeout(500);
  await page.mouse.click(EMPTY_SPOT.x, EMPTY_SPOT.y);
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
}

const frame = { id: 'F', type: 'frame', name: 'Flow', x: 0, y: 0, width: 640, height: 420 };
const box = (id, x, y, more = {}) => ({ id, type: 'rectangle', x, y, width: 160, height: 60, frameId: 'F', ...more });
const next = box('NEXT', 420, 40, { text: 'Next' });

test.beforeEach(async ({ request }) => {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
});

const CASES = [
  {
    name: 'a label with a tab character',
    draw: [frame, box('B', 40, 40, { text: 'B' }), next],
    then: a => a.update('B', { text: 'col1\tcol2' })
  },
  {
    name: 'a free text with a tab character',
    draw: [frame, { id: 'T', type: 'text', x: 40, y: 200, frameId: 'F', text: 'a\tb' }, next]
  },
  {
    name: 'a free text an arrow points at',
    draw: [frame, box('A', 40, 120, { text: 'A' }), { id: 'T', type: 'text', x: 40, y: 20, frameId: 'F', text: 'title' }, next],
    then: a => a.draw([{ id: 'AT', type: 'arrow', x: 200, y: 150, frameId: 'F', startElementId: 'A', endElementId: 'T' }])
  },
  {
    name: 'a diamond whose label is wider than the diamond',
    draw: [frame, { id: 'D', type: 'diamond', x: 40, y: 40, width: 140, height: 80, frameId: 'F', text: 'PaymentAuthorized?' }, next]
  },
  {
    name: 'a box drawn without a size',
    draw: [frame, { id: 'N', type: 'rectangle', x: 40, y: 40, frameId: 'F', text: 'Service' }, next]
  },
  {
    name: 'a label set to empty',
    draw: [frame, box('C', 40, 40, { text: 'Temp' }), next],
    then: a => a.update('C', { text: '' })
  },
  {
    name: 'an image',
    draw: [frame, { id: 'I', type: 'image', x: 40, y: 40, width: 100, height: 100, frameId: 'F', fileId: 'f1' }, next]
  },
  {
    // The copy of a box whose label the tab made a bound text keeps a link to
    // that label, which goes with the original.
    name: 'a copied box whose original is deleted',
    draw: [frame, box('B', 40, 40, { text: 'B' }), next],
    tabFormFirst: true,
    then: async a => {
      await expectAccepted(await a.duplicate('B'));
      return a.remove('B');
    }
  }
];

for (const { name, draw, then, tabFormFirst } of CASES) {
  test(`the user only clicks after the agent draws ${name}: the next write is accepted`, async ({ page, request }) => {
    const a = agent(request);
    await openTab(page);
    await expectAccepted(await a.draw(draw));
    if (tabFormFirst) {
      // The user presses Sync, so the server holds the tab's form, and the
      // agent reads the drawing after that.
      await page.waitForTimeout(500);
      const synced = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
      await syncButton(page).click();
      expect((await synced).ok()).toBeTruthy();
      await a.read();
    }
    if (then) await expectAccepted(await then(a));
    await clickEmptyCanvas(page);
    await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
  });
}

test('the user opens the tab after the agent drew and only clicks: the next write is accepted', async ({ page, request }) => {
  const a = agent(request);
  await expectAccepted(await a.draw([
    frame, box('B', 40, 40, { text: 'col1\tcol2' }),
    { id: 'D', type: 'diamond', x: 40, y: 140, width: 140, height: 80, frameId: 'F', text: 'PaymentAuthorized?' }, next
  ]));
  await openTab(page);
  await clickEmptyCanvas(page);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
});

// The scene is at zoom 1 with no scroll, so scene coordinates are canvas
// coordinates.
async function onCanvas(page, x, y) {
  const canvas = await page.locator('canvas.interactive').boundingBox();
  return { x: canvas.x + x, y: canvas.y + y };
}

async function dragBox(page, el, dx, dy) {
  const from = await onCanvas(page, el.x + el.width / 2, el.y + el.height / 2);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(from.x + (dx * i) / 10, from.y + (dy * i) / 10);
  await page.mouse.up();
}

const second = { id: 'G', type: 'frame', name: 'Other', x: 0, y: 460, width: 640, height: 200 };
const boxA = box('A', 40, 40, { text: 'A' });
const A_AT = { x: 40, y: 40, width: 160, height: 60 };
const xyOf = async (a, id) => { const el = (await a.read()).find(e => e.id === id); return [el.x, el.y]; };

test('the user presses Sync without changing anything: the next write is accepted', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, box('B', 40, 40, { text: 'col1\tcol2' }), next]));
  await page.waitForTimeout(500);
  const synced = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await synced).ok()).toBeTruthy();
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
});

test('the user drags a box in one drawing: a write to another drawing the tab rewrote is accepted', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([
    frame, boxA, next,
    second, box('C', 40, 520, { frameId: 'G', text: 'col1\tcol2' }), box('D', 420, 520, { frameId: 'G', text: 'D' })
  ]));
  await page.waitForTimeout(500);
  await dragBox(page, A_AT, 80, 120);
  await clickEmptyCanvas(page);
  expect((await a.update('NEXT', { text: 'Next v2' })).status).toBe(409);
  await expectAccepted(await a.update('D', { text: 'D v2' }));
});

// The drawing ends as it was. The box the tab sized by itself is not the user's.
test('the user drags a box and undoes it: the next write to that drawing is accepted', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, next, { id: 'N', type: 'rectangle', x: 40, y: 260, frameId: 'F', text: 'Service' }]));
  await page.waitForTimeout(500);
  await dragBox(page, A_AT, 80, 120);
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
  // Read past the agent, which would take the drawing's new revision.
  const stored = (await (await request.get('/api/elements')).json()).elements.find(el => el.id === 'A');
  expect([stored.x, stored.y]).toEqual([40, 40]);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
});

// The agent replaces a box the user's sync carried while the sync's answer
// is still on its way back to the tab.
test('the agent replaces a box while the user\'s sync is answered: the next click is not the user\'s', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await page.waitForTimeout(500);
  let landed, release;
  const syncLanded = new Promise(resolve => { landed = resolve; });
  let first = true;
  await page.route('**/api/elements/sync', async route => {
    if (!first) return route.continue();
    first = false;
    const response = await route.fetch();
    landed();
    await new Promise(resolve => { release = resolve; });
    await route.fulfill({ response });
  });
  await dragBox(page, A_AT, 80, 120);
  await syncLanded;
  await a.read();
  await expectAccepted(await a.remove('A'));
  await expectAccepted(await a.draw([{ id: 'A', type: 'diamond', x: 40, y: 40, width: 140, height: 80, frameId: 'F', text: 'PaymentAuthorized?' }]));
  await page.waitForTimeout(500);
  release();
  await page.waitForTimeout(500);
  await clickEmptyCanvas(page);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
});

// Clearing the canvas takes the user's unsent edit with it.
test('an edit waiting to sync when the canvas is cleared is not the user\'s after the agent draws again', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  const drawing = [frame, { id: 'D', type: 'diamond', x: 40, y: 40, width: 140, height: 80, frameId: 'F', text: 'PaymentAuthorized?' }, next];
  await expectAccepted(await a.draw(drawing));
  await page.waitForTimeout(500);
  await dragBox(page, { x: 40, y: 40, width: 140, height: 80 }, 80, 120);
  expect((await request.delete('/api/elements/clear')).ok()).toBeTruthy();
  await page.waitForTimeout(300);
  await expectAccepted(await a.draw(drawing));
  await page.waitForTimeout(500);
  await clickEmptyCanvas(page);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
});

// --- what must stay refused --------------------------------------------------

test('a box the user drags is protected, and only its drawing', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, next, second, box('C', 40, 520, { frameId: 'G', text: 'C' })]));
  await page.waitForTimeout(500);
  await dragBox(page, A_AT, 80, 120);
  await clickEmptyCanvas(page);
  expect((await a.update('A', { x: 40, y: 40 })).status).toBe(409);
  expect((await a.update('NEXT', { text: 'Next v2' })).status).toBe(409);
  await expectAccepted(await a.update('C', { text: 'C v2' }));
  expect(await xyOf(a, 'A')).toEqual([120, 160]);
});

test('a label the user rewrites is protected', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await page.waitForTimeout(500);
  const centre = await onCanvas(page, 120, 70);
  await page.mouse.click(centre.x, centre.y);
  await page.keyboard.press('Enter');
  await page.locator('textarea.excalidraw-wysiwyg').waitFor();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('user label');
  await page.keyboard.press('Escape');
  await clickEmptyCanvas(page);
  expect((await a.update('NEXT', { text: 'Next v2' })).status).toBe(409);
  const label = (await a.read()).find(el => el.type === 'text' && el.containerId === 'A');
  expect(label.originalText ?? label.text).toBe('user label');
});

test('a drag right after an agent write to the same drawing is protected', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, box('B', 220, 200, { text: 'B' }), next]));
  await page.waitForTimeout(500);
  await expectAccepted(await a.update('B', { text: 'col1\tcol2' }));
  await page.waitForTimeout(300);
  await dragBox(page, A_AT, 80, 120);
  await clickEmptyCanvas(page);
  expect((await a.update('NEXT', { text: 'Next v2' })).status).toBe(409);
  expect(await xyOf(a, 'A')).toEqual([120, 160]);
});

// The agent's write stops the tab's pending autosync; the move reaches the
// server with the user's next input (lost-move.mjs "clickafter").
test('a move still waiting to sync when the agent writes is protected after the next click', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await page.waitForTimeout(500);
  await dragBox(page, A_AT, 80, 120);
  await page.waitForTimeout(300);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
  await page.waitForTimeout(3000);
  await clickEmptyCanvas(page);
  expect((await a.update('A', { text: 'A v2' })).status).toBe(409);
  expect(await xyOf(a, 'A')).toEqual([120, 160]);
});

// The same move with no input after the agent's write: it still reaches the server.
test('a move still waiting to sync when the agent writes reaches the server without another input', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await page.waitForTimeout(500);
  await dragBox(page, A_AT, 80, 120);
  await page.waitForTimeout(300);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
  await page.waitForTimeout(3000);
  // Read past the agent, which would take the drawing's new revision.
  const stored = (await (await request.get('/api/elements')).json()).elements.find(el => el.id === 'A');
  expect([stored.x, stored.y]).toEqual([120, 160]);
  expect((await a.update('A', { text: 'A v2' })).status).toBe(409);
});

// The tab wraps the long label, so the body grows and the tab refits the
// part's line. That refit holds autosync too, and may be the last hold to end.
const LONG_LABEL = 'orders database primary PostgreSQL cluster with read replicas in three regions';
const storedDb = box('DB', 300, 200, { width: 200, height: 80, part: 'cylinder', text: 'orders' });
const storedA = async request => (await (await request.get('/api/elements')).json()).elements.find(el => el.id === 'A');
for (const how of ['draws', 'relabels']) {
  test(`a move still waiting to sync when the agent ${how} a cylinder with a long label reaches the server without another input`, async ({ page, request }) => {
    const a = agent(request);
    await openTab(page);
    await expectAccepted(await a.draw([frame, boxA, next, ...(how === 'relabels' ? [storedDb] : [])]));
    await page.waitForTimeout(500);
    await dragBox(page, A_AT, 80, 120);
    await page.waitForTimeout(300);
    await expectAccepted(how === 'draws'
      ? await a.draw([{ ...storedDb, text: LONG_LABEL }])
      : await a.update('DB', { text: LONG_LABEL }));
    await page.waitForTimeout(3000);
    // Read past the agent, which would take the drawing's new revision.
    const stored = await storedA(request);
    expect([stored.x, stored.y]).toEqual([120, 160]);
    expect((await a.update('A', { text: 'A v2' })).status).toBe(409);
  });
}

// A viewport change the agent asks for lands right after its write, so the
// tab's hold for the viewport can be the last to end.
test('a move still waiting to sync when a viewport change overlaps the agent\'s write reaches the server without another input', async ({ page, request }) => {
  test.setTimeout(60000);
  let overlap = false;
  const caught = [];
  await page.routeWebSocket(/^ws:/, ws => {
    const server = ws.connectToServer();
    ws.onMessage(message => server.send(message));
    server.onMessage(message => {
      const type = overlap ? JSON.parse(message).type : undefined;
      if (type !== 'element_updated' && type !== 'set_viewport') return ws.send(message);
      caught.push({ type, message });
      if (caught.length < 2) return;
      overlap = false;
      const [write, viewport] = ['element_updated', 'set_viewport'].map(t => caught.find(c => c.type === t).message);
      caught.length = 0;
      ws.send(write);
      setTimeout(() => ws.send(viewport), 0);
    });
  });
  await openTab(page);
  for (let trial = 0; trial < 4; trial++) {
    expect((await request.delete('/api/elements/clear')).ok()).toBeTruthy();
    const a = agent(request);
    await expectAccepted(await a.draw([frame, boxA, next]));
    expect((await request.post('/api/viewport', { data: { zoom: 1, offsetX: 0, offsetY: 0 } })).ok()).toBeTruthy();
    await page.waitForTimeout(400);
    await dragBox(page, A_AT, 80, 120);
    await page.waitForTimeout(200);
    overlap = true;
    const [written] = await Promise.all([
      a.update('NEXT', { text: `Next ${trial}` }),
      request.post('/api/viewport', { data: { zoom: 1.01 } })
    ]);
    await expectAccepted(written);
    await page.waitForTimeout(2800);
    const stored = await storedA(request);
    expect([stored.x, stored.y], `trial ${trial}`).toEqual([120, 160]);
  }
});

// A sync a hold kept back belongs to the scene of that moment. Once the
// canvas is cleared, the tab has no edit to send.
test('after a long-label write and a cleared canvas, an agent drawing makes the tab send nothing', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await page.waitForTimeout(500);
  await dragBox(page, A_AT, 80, 120);
  await page.waitForTimeout(300);
  await expectAccepted(await a.draw([{ ...storedDb, text: LONG_LABEL }]));
  await page.waitForTimeout(3000);
  expect((await request.delete('/api/elements/clear')).ok()).toBeTruthy();
  await page.waitForTimeout(300);
  const syncs = syncsOf(page);
  await expectAccepted(await a.draw([frame, box('FRESH', 40, 40, { text: 'Fresh' })]));
  await page.waitForTimeout(AUTOSYNC_WAIT_MS + 500);
  expect(syncs).toHaveLength(0);
});

// The user drags while the agent's write waits for a font it uses.
test('a move made while an agent write waits for its font reaches the server without another input', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await page.waitForTimeout(500);
  await page.route('**/*.woff2', async route => {
    await new Promise(resolve => setTimeout(resolve, 1200));
    await route.continue();
  });
  // Font family 7 is one the tab has not loaded yet.
  const written = a.draw([box('NF', 220, 260, { text: 'Hello', fontFamily: 7 })]);
  await page.waitForTimeout(150);
  await dragBox(page, A_AT, 80, 120);
  await expectAccepted(await written);
  await page.waitForTimeout(3500);
  const stored = await storedA(request);
  expect([stored.x, stored.y]).toEqual([120, 160]);
  expect((await a.update('A', { text: 'A v2' })).status).toBe(409);
});

// Each tab's sync replaces the whole scene, so a tab that syncs after another
// cannot know what the server holds.
test('with two tabs, a move one tab sends back after the other tab synced is protected', async ({ page, request, context }) => {
  const a = agent(request);
  await openTab(page);
  const other = await context.newPage();
  await openTab(other);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await page.waitForTimeout(500);
  await dragBox(page, A_AT, 80, 120);
  await clickEmptyCanvas(page);
  // The other tab still shows A where the agent drew it.
  await other.mouse.click(EMPTY_SPOT.x, EMPTY_SPOT.y);
  await other.waitForTimeout(AUTOSYNC_WAIT_MS);
  await a.read();
  await page.bringToFront();
  await clickEmptyCanvas(page);
  expect((await a.update('A', { x: 50, y: 40 })).status).toBe(409);
});

// The first tab still holds A where the agent drew it. An agent write must
// not make that tab send its older scene back while the user leaves it alone.
test('with two tabs, an agent write does not make the tab the user left alone send its older scene', async ({ page, request, context }) => {
  const a = agent(request);
  await openTab(page);
  const other = await context.newPage();
  await openTab(other);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await clickEmptyCanvas(page);
  await other.waitForTimeout(500);
  await dragBox(other, A_AT, 80, 120);
  await other.waitForTimeout(AUTOSYNC_WAIT_MS);
  await a.read();
  const syncs = syncsOf(page);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
  await page.waitForTimeout(3000);
  // Read past the agent, which would take the drawing's new revision.
  const stored = (await (await request.get('/api/elements')).json()).elements.find(el => el.id === 'A');
  expect([stored.x, stored.y]).toEqual([120, 160]);
  expect(syncs).toHaveLength(0);
});

// --- parts (PR 06) -----------------------------------------------------------
// The tab redraws a part's line from its body. That line is never the user's
// change; the body is.

const cylinder = box('DB', 40, 40, { width: 200, height: 80, part: 'cylinder', text: 'orders' });

function syncsOf(page) {
  const sent = [];
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/api/elements/sync')) sent.push(r.postDataJSON());
  });
  return sent;
}

test('a cylinder the user resizes is protected', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, cylinder, next]));
  const syncs = syncsOf(page);
  await page.waitForTimeout(500);
  // Select the body by its label, then drag its bottom-right handle.
  const centre = await onCanvas(page, 140, 80);
  await page.mouse.click(centre.x, centre.y);
  const handle = await onCanvas(page, 248, 128);
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x + 80, handle.y + 60, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
  expect((await a.update('NEXT', { text: 'Next v2' })).status).toBe(409);
  const stored = (await (await request.get('/api/elements')).json()).elements.find(el => el.id === 'DB');
  expect(stored.width).toBeGreaterThan(260);
  const named = syncs.flatMap(s => s.userChangedIds ?? []);
  expect(named).toContain('DB');
  expect(named).not.toContain('DB~deco');
});

// The tab moves a stroke colour picked for a cylinder onto its line. The
// colour is still the user's change.
test('a cylinder colour the user picks is protected', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, cylinder, next]));
  const syncs = syncsOf(page);
  await page.waitForTimeout(500);
  const centre = await onCanvas(page, 140, 80);
  await page.mouse.click(centre.x, centre.y);
  await page.getByTestId('color-top-pick-#e03131').click();
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
  expect((await a.update('NEXT', { text: 'Next v2' })).status).toBe(409);
  const stored = (await (await request.get('/api/elements')).json()).elements;
  expect(stored.find(el => el.id === 'DB~deco').strokeColor).toBe('#e03131');
  expect(syncs.flatMap(s => s.userChangedIds ?? [])).not.toContain('DB~deco');
});

// The tab refits a part's line after each user edit. A second move made
// while the first move's sync is answered is still the user's.
for (const [name, target] of [['a box', box('DB', 40, 40, { width: 200, height: 80, text: 'orders' })], ['a cylinder', cylinder]]) {
  test(`${name} the user moves again while its first sync is answered is protected`, async ({ page, request }) => {
    const a = agent(request);
    await openTab(page);
    await expectAccepted(await a.draw([frame, target, next]));
    await page.waitForTimeout(500);
    const syncs = syncsOf(page);
    let sent = 0;
    await page.route('**/api/elements/sync', async route => {
      // A slow connection: the first sync takes 400 ms to reach the server.
      if (++sent === 1) await new Promise(resolve => setTimeout(resolve, 400));
      await route.continue();
    });
    await dragBox(page, { x: 40, y: 40, width: 200, height: 80 }, 40, 40);
    await page.waitForRequest(r => r.method() === 'POST' && r.url().endsWith('/api/elements/sync'));
    // The style panel now covers the left of the box, so take it near its right edge.
    const from = await onCanvas(page, 262, 120);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(from.x + 4 * i, from.y + 12 * i);
    await page.mouse.up();
    await page.waitForResponse(r => r.url().endsWith('/api/elements/sync'));
    await a.read();
    await page.waitForTimeout(2500);
    const stored = (await (await request.get('/api/elements')).json()).elements.find(el => el.id === 'DB');
    expect([stored.x, stored.y], 'the second move reached the server').toEqual([120, 200]);
    expect(syncs.map(s => s.userChangedIds.includes('DB'))).toEqual([true, true]);
    expect((await a.update('NEXT', { text: 'Next v2' })).status).toBe(409);
  });
}

// The cylinder ends as it was, so the tab's form of it matches the server's.
test('the user drags a cylinder and undoes it: the next write to that drawing is accepted', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, { ...cylinder, strokeColor: '#1971c2', backgroundColor: '#a5d8ff' }, next]));
  await page.waitForTimeout(500);
  const centre = await onCanvas(page, 140, 80);
  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(centre.x + 8 * i, centre.y + 12 * i);
  await page.mouse.up();
  await page.keyboard.press('ControlOrMeta+z');
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
  const stored = (await (await request.get('/api/elements')).json()).elements.find(el => el.id === 'DB');
  expect([stored.x, stored.y]).toEqual([40, 40]);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
});

test('an agent resize and recolour of a cylinder with the tab open are not the user\'s change', async ({ page, request }) => {
  const a = agent(request);
  await openTab(page);
  await expectAccepted(await a.draw([frame, cylinder, next]));
  await clickEmptyCanvas(page);
  const syncs = syncsOf(page);
  await expectAccepted(await a.update('DB', { width: 320, height: 160 }));
  await expectAccepted(await a.update('DB', { strokeColor: '#2f9e44' }));
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
  // The user presses Sync: the tab sends back the line the server fitted.
  await page.waitForTimeout(500);
  const synced = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await synced).ok()).toBeTruthy();
  expect(syncs.flatMap(s => s.userChangedIds ?? [])).not.toContain('DB~deco');
  await expectAccepted(await a.update('DB', { text: 'orders v2' }));
});

// --- second review ----------------------------------------------------------

// The tab moves a cylinder's line beside its body when the user changes the
// body's layer. That move must not touch any other element, or the tab takes
// a box it changed itself for the user's.
test('the user sends a loose cylinder to the back while a sync is answered: a write to the other drawing is accepted', async ({ page, request }) => {
  test.setTimeout(60000);
  const a = agent(request);
  await openTab(page);
  // A first drag on a freshly opened tab sends no sync.
  await clickEmptyCanvas(page);
  await expectAccepted(await a.draw([
    { id: 'G', type: 'frame', name: 'G', x: 260, y: 60, width: 420, height: 220 },
    { id: 'A', type: 'rectangle', frameId: 'G', x: 300, y: 110, width: 120, height: 60, text: 'A' },
    { id: 'GN', type: 'rectangle', frameId: 'G', x: 500, y: 110, width: 120, height: 60, text: 'GN' },
    { id: 'DB', type: 'rectangle', part: 'cylinder', x: 300, y: 340, width: 200, height: 80, text: 'DB' },
  ]));
  await page.waitForTimeout(500);
  const syncs = [];
  let releaseFirst;
  let firstLanded;
  const landed = new Promise(resolve => { firstLanded = resolve; });
  const handler = async route => {
    syncs.push(route.request().postDataJSON().userChangedIds);
    if (syncs.length > 1) return route.continue();
    const response = await route.fetch();
    firstLanded();
    await new Promise(resolve => { releaseFirst = resolve; });
    await route.fulfill({ response });
  };
  await page.route('**/api/elements/sync', handler);
  await dragBox(page, { x: 300, y: 110, width: 120, height: 60 }, 40, 0);
  await expect.poll(() => syncs.length, 'the drag syncs').toBe(1);
  await landed;
  const db = await onCanvas(page, 400, 380);
  await page.mouse.click(db.x, db.y, { button: 'right' });
  await page.getByText('Send to back', { exact: true }).first().click();
  await page.waitForTimeout(100);
  releaseFirst();
  await page.waitForTimeout(150);
  await a.read();
  await expectAccepted(await a.remove('A'));
  await expectAccepted(await a.draw([{ id: 'A', type: 'diamond', x: 300, y: 110, width: 140, height: 80, frameId: 'G', text: 'PaymentAuthorized?' }]));
  await page.waitForTimeout(2200);
  const written = await a.update('GN', { text: 'GN v2' });
  await page.unroute('**/api/elements/sync', handler);
  expect(syncs[1] ?? [], 'the sync of the layer change names only the cylinder').not.toContain('A');
  await expectAccepted(written);
});

// The agent's update reaches the tab the user left alone right before the
// other tab's sync does. What that tab then holds is the server's scene, not
// an edit of its own.
test('with two tabs, an agent write that arrives right before the other tab\'s sync does not make the tab the user left alone send', async ({ request, context }) => {
  test.setTimeout(60000);
  const page = await context.newPage();
  const other = await context.newPage();
  let holding = false;
  const held = [];
  await page.routeWebSocket(/^ws:/, ws => {
    const server = ws.connectToServer();
    ws.onMessage(message => server.send(message));
    server.onMessage(message => {
      const type = holding ? JSON.parse(message).type : undefined;
      if (type !== 'element_updated' && type !== 'elements_synced') return ws.send(message);
      held.push({ type, message });
      if (held.length < 2) return;
      holding = false;
      ws.send(held.find(h => h.type === 'element_updated').message);
      ws.send(held.find(h => h.type === 'elements_synced').message);
    });
  });
  const a = agent(request);
  await openTab(page);
  await openTab(other);
  await expectAccepted(await a.draw([frame, boxA, next]));
  await clickEmptyCanvas(page);
  const syncs = syncsOf(page);
  holding = true;
  await dragBox(other, A_AT, 80, 120);
  await other.waitForResponse(r => r.url().endsWith('/api/elements/sync'));
  await a.read();
  await expectAccepted(await a.update('NEXT', { text: 'Next v2' }));
  await page.waitForTimeout(3000);
  const stored = (await (await request.get('/api/elements')).json()).elements.find(el => el.id === 'A');
  expect(held.map(h => h.type).sort(), 'both messages reached the tab').toEqual(['element_updated', 'elements_synced']);
  expect(syncs).toHaveLength(0);
  expect([stored.x, stored.y]).toEqual([120, 160]);
});
