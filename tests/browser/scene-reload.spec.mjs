import { test, expect } from '@playwright/test';
import { frameScene, mixedScene, pixelFile } from './fixtures.mjs';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });
const warning = page => page.getByRole('alert').filter({ hasText: 'Sync is paused' });

async function serverScene(request) {
  const response = await request.get('/api/elements');
  expect(response.ok()).toBeTruthy();
  return (await response.json()).elements;
}

async function seed(request, elements) {
  const response = await request.post('/api/elements/sync', { data: { elements } });
  expect(response.ok()).toBeTruthy();
}

async function sync(page, request) {
  await expect(syncButton(page)).toBeEnabled();
  const completed = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  await syncButton(page).click();
  expect((await completed).ok()).toBeTruthy();
  return serverScene(request);
}

function expectFrame(elements) {
  expect(elements.find(e => e.id === 'frame-repro-1')).toMatchObject({
    type: 'frame', name: 'repro-frame', x: 0, y: 0, width: 400, height: 300,
  });
  for (const id of ['text-repro-1', 'text-repro-2']) {
    expect(elements.find(e => e.id === id)).toMatchObject({ type: 'text', frameId: 'frame-repro-1' });
  }
}

// Use the real backend except where a specific corrupt/delayed wire message is
// injected. No Excalidraw mocks or production-only test API are involved.
async function interceptSocket(page, { forwardInitial = true } = {}) {
  let client;
  let upstream;
  await page.routeWebSocket('**', socket => {
    client = socket;
    upstream = socket.connectToServer();
    upstream.onMessage(message => {
      if (!forwardInitial && JSON.parse(String(message)).type === 'initial_elements') return;
      socket.send(message);
    });
  });
  return {
    send: message => client.send(JSON.stringify(message)),
    reconnect: () => {
      upstream.close();
      client.close({ code: 1012, reason: 'test reconnect' });
    },
  };
}

test.beforeEach(async ({ request }) => {
  await seed(request, []);
});

test('native frame survives real WebSocket load, repeated reload and sync', async ({ page, request }) => {
  await seed(request, frameScene());
  await page.goto('/');
  for (let i = 0; i < 3; i++) {
    await expect(page.getByText('repro-frame', { exact: true })).toBeVisible();
    const scene = await sync(page, request);
    expect(scene).toHaveLength(3);
    expectFrame(scene);
    if (i < 2) await page.reload();
  }
});

test('HTTP fallback restores frames when the initial WebSocket scene is missed', async ({ page, request }) => {
  await seed(request, frameScene());
  await interceptSocket(page, { forwardInitial: false });
  await page.goto('/');
  expectFrame(await sync(page, request));
});

test('a frame drawn with the UI survives sync, reload and another edit', async ({ page, request }) => {
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  await page.mouse.click(850, 650); // keyboard shortcuts are scoped to the editor
  await page.keyboard.press('f');
  await page.mouse.move(350, 250);
  await page.mouse.down();
  await page.mouse.move(750, 550, { steps: 8 });
  await page.mouse.up();
  const original = await sync(page, request);
  const frame = original.find(e => e.type === 'frame');
  expect(frame).toBeDefined();
  await page.reload();
  await expect(syncButton(page)).toBeEnabled();
  await page.mouse.click(850, 650);
  await page.keyboard.press('r');
  await expect(page.getByRole('radio', { name: 'Rectangle', exact: true })).toBeChecked();
  await page.mouse.move(450, 350);
  await page.mouse.down();
  await page.mouse.move(550, 450, { steps: 5 });
  await page.mouse.up();
  const result = await sync(page, request);
  expect(result.find(e => e.id === frame.id)).toMatchObject({
    type: 'frame', x: frame.x, y: frame.y, width: frame.width, height: frame.height,
  });
  expect(result.some(e => e.type === 'rectangle' && e.frameId === frame.id)).toBeTruthy();
});

test('reconnect and server incremental updates preserve an existing frame', async ({ page, request }) => {
  await seed(request, frameScene());
  const socket = await interceptSocket(page);
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  socket.reconnect();
  await expect(page.getByText('Disconnected', { exact: true })).toBeVisible();
  await expect(syncButton(page)).toBeDisabled();
  await expect(syncButton(page)).toBeEnabled({ timeout: 15000 });
  const created = await request.post('/api/elements', {
    data: { id: 'server-added', type: 'rectangle', x: 500, y: 350, width: 120, height: 80 },
  });
  expect(created.ok()).toBeTruthy();
  // Allow the WebSocket event to run before sending a full-scene writeback.
  await page.waitForTimeout(150);
  expect((await sync(page, request)).map(e => e.id)).toContain('server-added');
  expectFrame(await serverScene(request));
});

test('successful Mermaid import and SVG export retain the frame scene', async ({ page, request }) => {
  await seed(request, frameScene());
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const completion = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  const imported = await request.post('/api/elements/from-mermaid', { data: { mermaidDiagram: 'flowchart LR; A[One]-->B[Two]' } });
  expect(imported.ok()).toBeTruthy();
  expect((await completion).ok()).toBeTruthy();
  const scene = await serverScene(request);
  expectFrame(scene);
  expect(scene.length).toBeGreaterThan(3);
  const exported = await request.post('/api/export/image', { data: { format: 'svg' } });
  expect(exported.ok()).toBeTruthy();
  const result = await exported.json();
  expect(result.data).toContain('<svg');
  expect(result.data).toContain('Hello inside frame');
  expectFrame(await serverScene(request));
});

test('HTTP failure pauses sync and a successful retry recovers the scene', async ({ page, request }) => {
  await seed(request, frameScene());
  await interceptSocket(page, { forwardInitial: false });
  await page.route('**/api/elements', route => route.fulfill({ status: 503, json: { success: false } }));
  await page.goto('/');
  await expect(warning(page)).toBeVisible();
  await expect(syncButton(page)).toBeDisabled();
  await page.unroute('**/api/elements');
  await page.getByRole('button', { name: 'Retry loading' }).click();
  expectFrame(await sync(page, request));
});

async function pausedTab(page) {
  await interceptSocket(page, { forwardInitial: false });
  await page.route('**/api/elements', route => route.fulfill({ status: 503, json: { success: false } }));
  await page.goto('/');
  await expect(warning(page)).toBeVisible();
}

test('a screenshot from a single paused tab fails at once with the tab error', async ({ page, request }) => {
  await seed(request, frameScene());
  await pausedTab(page);
  const shot = await request.post('/api/export/image', { data: { format: 'png' }, timeout: 5000 });
  expect(shot.ok()).toBeFalsy();
  expect((await shot.json()).error).toContain('export is paused');
});

test('a screenshot with one paused tab and one loaded tab returns the loaded image', async ({ page, request }) => {
  await seed(request, frameScene());
  await pausedTab(page);
  const loaded = await page.context().newPage();
  await loaded.goto('/');
  await expect(syncButton(loaded)).toBeEnabled();
  const shot = await request.post('/api/export/image', { data: { format: 'svg' } });
  expect(shot.ok()).toBeTruthy();
  expect((await shot.json()).data).toContain('Hello inside frame');
});

test('mixed native elements retain stacking order, bindings and shorthand labels', async ({ page, request }) => {
  await request.post('/api/files', { data: { files: [pixelFile] } });
  const original = mixedScene();
  await seed(request, original);
  await page.goto('/');
  const result = await sync(page, request);
  expectFrame(result);
  expect(result.filter(e => original.some(source => source.id === e.id)).map(e => e.id))
    .toEqual(original.map(e => e.id));
  expect(result.find(e => e.id === 'label').containerId).toBe('shape');
  expect(result.find(e => e.id === 'arrow').startBinding.elementId).toBe('shape');
  expect(result.find(e => e.id === 'image').fileId).toBe('pixel');
  expect(result.find(e => e.id === 'freehand').points).toEqual([[0, 0], [20, 20], [40, 0]]);
  expect(result.some(e => e.type === 'text' && e.text === 'Agent label' && e.containerId === 'shorthand')).toBeTruthy();
});

for (const [name, badElement] of [
  ['unknown element type', { id: 'bad', type: 'future-element', x: 0, y: 0, width: 100, height: 100 }],
  ['silently filtered tiny frame', { id: 'bad', type: 'frame', x: 0, y: 0, width: 0, height: 0 }],
]) {
  test(`${name} blocks manual, automatic and Mermaid sync without changing server data`, async ({ page, request }) => {
    await seed(request, [...frameScene(), badElement]);
    const before = await serverScene(request);
    const writes = [];
    page.on('request', r => {
      if (r.method() === 'POST' && r.url().endsWith('/api/elements/sync')) writes.push(r);
    });
    await page.goto('/');
    await expect(warning(page)).toBeVisible();
    await expect(syncButton(page)).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Clear Canvas', exact: true })).toBeDisabled();
    await page.mouse.click(500, 400);
    await page.keyboard.press('Delete');
    await request.post('/api/elements/from-mermaid', { data: { mermaidDiagram: 'flowchart LR; A-->B' } });
    await page.waitForTimeout(1600); // cover the actual 1200 ms autosync debounce
    expect(writes).toHaveLength(0);
    expect(await serverScene(request)).toEqual(before);
    await seed(request, frameScene());
    await page.getByRole('button', { name: 'Retry loading' }).click();
    expectFrame(await sync(page, request));
  });
}

test('failed remote restore preserves visible scene and cancels a pending autosync', async ({ page, request }) => {
  await seed(request, frameScene());
  const socket = await interceptSocket(page);
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const before = await serverScene(request);
  const writes = [];
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/api/elements/sync')) writes.push(r);
  });
  await page.mouse.click(850, 650);
  await page.keyboard.press('r');
  await expect(page.getByRole('radio', { name: 'Rectangle', exact: true })).toBeChecked();
  await page.mouse.move(750, 450);
  await page.mouse.down();
  await page.mouse.move(850, 550, { steps: 5 });
  await page.mouse.up();
  socket.send({ type: 'initial_elements', elements: [...frameScene(), { id: 'broken', type: 'frame', x: null, y: 0 }] });
  await expect(warning(page)).toBeVisible();
  await expect(page.getByText('repro-frame', { exact: true })).toBeVisible();
  await page.waitForTimeout(1600);
  expect(writes).toHaveLength(0);
  expect(await serverScene(request)).toEqual(before);
});

test('an older HTTP success cannot unlock sync after a newer WebSocket failure', async ({ page, request }) => {
  await seed(request, frameScene());
  const socket = await interceptSocket(page, { forwardInitial: false });
  const pending = [];
  await page.route('**/api/elements', route => pending.push(route));
  await page.goto('/');
  await expect.poll(() => pending.length).toBeGreaterThan(0);
  socket.send({ type: 'initial_elements', elements: [{ id: 'bad', type: 'frame', x: 0, y: 0, width: 0, height: 0 }] });
  await expect(warning(page)).toBeVisible();
  for (const route of pending) await route.fulfill({ json: { success: true, elements: frameScene() } });
  await page.waitForTimeout(300);
  await expect(warning(page)).toBeVisible();
  await expect(syncButton(page)).toBeDisabled();
  expectFrame(await serverScene(request));
});

test('a newer empty WebSocket scene wins over an older HTTP scene', async ({ page, request }) => {
  await seed(request, frameScene());
  const socket = await interceptSocket(page, { forwardInitial: false });
  const pending = [];
  await page.route('**/api/elements', route => pending.push(route));
  await page.goto('/');
  await expect.poll(() => pending.length).toBeGreaterThan(0);
  await seed(request, []);
  socket.send({ type: 'initial_elements', elements: [] });
  await expect(syncButton(page)).toBeEnabled();
  for (const route of pending) await route.fulfill({ json: { success: true, elements: frameScene() } });
  await page.waitForTimeout(300);
  expect(await sync(page, request)).toEqual([]);
});

test('explicit clear succeeds after loading and remains empty on reload', async ({ page, request }) => {
  await seed(request, frameScene());
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  await page.getByRole('button', { name: 'Clear Canvas', exact: true }).click();
  await expect.poll(() => serverScene(request)).toEqual([]);
  await page.reload();
  expect(await sync(page, request)).toEqual([]);
});

test('normal select-all deletion can still autosync an empty scene', async ({ page, request }) => {
  await seed(request, frameScene());
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  await page.mouse.click(850, 650);
  await page.keyboard.press('v');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Delete');
  // Excalidraw deletes the selected frame first and selects its remaining
  // children. A second Delete removes those children as well.
  await page.keyboard.press('Delete');
  await expect.poll(() => serverScene(request)).toEqual([]);
  await page.reload();
  expect(await sync(page, request)).toEqual([]);
});

test('failed clear keeps the visible and saved scene protected', async ({ page, request }) => {
  await seed(request, frameScene());
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const before = await serverScene(request);
  await page.route('**/api/elements/clear', route => route.fulfill({ status: 503, json: { error: 'unavailable' } }));
  await page.getByRole('button', { name: 'Clear Canvas', exact: true }).click();
  await expect(warning(page)).toBeVisible();
  await expect(page.getByText('repro-frame', { exact: true })).toBeVisible();
  expect(await serverScene(request)).toEqual(before);
});

test('server updates to a labelled box keep one label and apply new label text', async ({ page, request }) => {
  const labels = scene => scene.filter(e => e.type === 'text' && e.containerId === 'box');
  const put = async data => expect((await request.put('/api/elements/box', { data })).ok()).toBeTruthy();
  expect((await request.post('/api/elements', {
    data: { id: 'box', type: 'rectangle', x: 0, y: 0, width: 200, height: 60, label: { text: 'before' } },
  })).ok()).toBeTruthy();
  await page.goto('/');
  // Before the first sync the stored box still carries the agent's `label`.
  await expect(syncButton(page)).toBeEnabled();
  await put({ y: 200 });
  await expect.poll(async () => (await sync(page, request)).find(e => e.id === 'box').y).toBe(200);
  expect(labels(await serverScene(request))).toHaveLength(1);

  await put({ label: { text: 'after' } });
  await expect.poll(async () => labels(await sync(page, request)).map(e => e.text)).toEqual(['after']);
});

test('first load measures text after its font file arrives', async ({ page, request }) => {
  const text = 'retryCount <= 3';
  // Serve Excalidraw's CDN fonts from node_modules, late, so the first scene
  // would be measured with a fallback font if the canvas did not wait.
  const fonts = join(dirname(fileURLToPath(import.meta.url)), '../../node_modules/@excalidraw/excalidraw/dist/prod/fonts');
  await page.route('https://esm.sh/**/fonts/**', async route => {
    const [family, file] = new URL(route.request().url()).pathname.split('/').slice(-2);
    await new Promise(resolve => setTimeout(resolve, 1500));
    await route.fulfill({ body: readFileSync(join(fonts, family, file)), contentType: 'font/woff2' });
  });
  expect((await request.post('/api/elements', {
    data: { id: 'code', type: 'text', x: 0, y: 0, text, fontFamily: 8, fontSize: 16 },
  })).ok()).toBeTruthy();
  await page.goto('/');
  const stored = (await sync(page, request)).find(e => e.id === 'code');
  const measured = await page.evaluate(async text => {
    await document.fonts.load('16px "Comic Shanns"', text);
    const context = document.createElement('canvas').getContext('2d');
    context.font = '16px "Comic Shanns"';
    return context.measureText(text).width;
  }, text);
  expect(Math.abs(stored.width - measured)).toBeLessThan(2);
});

test('an autosync waits for a server change that is still loading its font', async ({ page, request }) => {
  const fonts = join(dirname(fileURLToPath(import.meta.url)), '../../node_modules/@excalidraw/excalidraw/dist/prod/fonts');
  let releaseFont;
  const fontHeld = new Promise(resolve => { releaseFont = resolve; });
  await page.route('https://esm.sh/**/fonts/**', async route => {
    const [family, file] = new URL(route.request().url()).pathname.split('/').slice(-2);
    if (family === 'ComicShanns') await fontHeld;
    await route.fulfill({ body: readFileSync(join(fonts, family, file)), contentType: 'font/woff2' });
  });
  expect((await request.post('/api/elements', {
    data: { id: 'box', type: 'rectangle', x: 0, y: 0, width: 200, height: 60, label: { text: 'before' } },
  })).ok()).toBeTruthy();
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const writes = [];
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/api/elements/sync')) writes.push(r);
  });
  // The click arms the 1200 ms autosync. The tab applies the change only after
  // its font arrives, so a sync before that would carry the old label back.
  await page.mouse.click(850, 650);
  expect((await request.put('/api/elements/box', { data: { label: { text: 'after', fontFamily: 8 } } })).ok()).toBeTruthy();
  await page.waitForTimeout(2000);
  expect(writes).toHaveLength(0);
  expect((await serverScene(request)).find(e => e.id === 'box').label.text).toBe('after');
  releaseFont();
  await expect.poll(async () => (await sync(page, request))
    .filter(e => e.type === 'text' && e.containerId === 'box').map(e => e.text)).toEqual(['after']);
});

async function codeEvidenceArrow(request) {
  const { projectRoot } = await (await request.get('/health')).json();
  const quote = 'await callPayments(order)';
  writeFileSync(join(projectRoot, 'orders.ts'), `export async function place(order) {\n  ${quote};\n}\n`);
  const evidence = { tag: 'code', path: 'orders.ts', quote };
  const created = await request.post('/api/elements/batch', { data: { elements: [
    { id: 'ev', type: 'arrow', x: 300, y: 300, width: 200, height: 0, points: [[0, 0], [200, 0]], evidence },
  ] } });
  expect(created.ok()).toBeTruthy();
  return { projectRoot, evidence };
}

async function dragArrow(page) {
  await expect(syncButton(page)).toBeEnabled();
  const canvas = await page.locator('canvas.interactive').boundingBox();
  await page.mouse.click(850, 650);
  await page.keyboard.press('v');
  await page.mouse.move(canvas.x + 400, canvas.y + 300);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 400, canvas.y + 400, { steps: 8 });
  await page.mouse.up();
}

test('code evidence survives a browser drag and sync', async ({ page, request }) => {
  const { evidence } = await codeEvidenceArrow(request);
  await page.goto('/');
  await dragArrow(page);
  const arrow = (await sync(page, request)).find(e => e.id === 'ev');
  expect(arrow.y).toBeGreaterThan(300);
  expect(arrow.evidence).toEqual(evidence);
});

test('a browser move syncs even after the evidence code is gone', async ({ page, request }) => {
  const { projectRoot, evidence } = await codeEvidenceArrow(request);
  writeFileSync(join(projectRoot, 'orders.ts'), 'export {};\n');
  await page.goto('/');
  await dragArrow(page);
  const arrow = (await sync(page, request)).find(e => e.id === 'ev');
  expect(arrow.y).toBeGreaterThan(300);
  expect(arrow.evidence).toEqual(evidence);
});

test('code evidence survives a browser reload', async ({ page, request }) => {
  const { evidence } = await codeEvidenceArrow(request);
  await page.goto('/');
  await sync(page, request);
  await page.reload();
  expect((await sync(page, request)).find(e => e.id === 'ev').evidence).toEqual(evidence);
});

test('sync ignores the evidence a browser sends', async ({ request }) => {
  const { evidence } = await codeEvidenceArrow(request);
  const [arrow] = await serverScene(request);
  const forged = { tag: 'design' };
  await seed(request, [{ ...arrow, evidence: forged }, { ...arrow, id: 'copy', evidence: forged }]);
  const scene = await serverScene(request);
  expect(scene.find(e => e.id === 'ev').evidence).toEqual(evidence);
  expect(scene.find(e => e.id === 'copy')).not.toHaveProperty('evidence');
});

test('a browser copy of an evidence arrow carries no evidence', async ({ page, request }) => {
  const { evidence } = await codeEvidenceArrow(request);
  await page.goto('/');
  await dragArrow(page);
  await page.keyboard.press('ControlOrMeta+d');
  const scene = await sync(page, request);
  const arrows = scene.filter(e => e.type === 'arrow');
  expect(arrows).toHaveLength(2);
  expect(arrows.find(e => e.id === 'ev').evidence).toEqual(evidence);
  expect(arrows.find(e => e.id !== 'ev')).not.toHaveProperty('evidence');
});

test('a canvas screenshot shows no evidence text', async ({ page, request }) => {
  const { evidence } = await codeEvidenceArrow(request);
  expect((await request.post('/api/elements', {
    data: { id: 'caption', type: 'text', x: 300, y: 200, text: 'Order flow' },
  })).ok()).toBeTruthy();
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
  const shot = await request.post('/api/export/image', { data: { format: 'svg' } });
  expect(shot.ok()).toBeTruthy();
  const svg = (await shot.json()).data;
  expect(svg).toContain('Order flow');
  expect(svg).not.toContain(evidence.path);
  expect(svg).not.toContain(evidence.quote);
});

test('repeated screenshots leave a bound arrow and its saved state exactly as they were', async ({ page, request }) => {
  const added = await request.post('/api/elements/batch', { data: { elements: [
    { id: 'fa', type: 'frame', name: 'Order flow', x: 0, y: 0, width: 600, height: 300 },
    { id: 'a1', type: 'rectangle', x: 40, y: 40, width: 200, height: 60, frameId: 'fa', text: 'Order API' },
    { id: 'ax', type: 'arrow', x: 240, y: 70, frameId: 'fa', startElementId: 'a1', endElementId: 'b1' },
    { id: 'fb', type: 'frame', name: 'Order internals', x: 800, y: 0, width: 400, height: 300 },
    { id: 'b1', type: 'rectangle', x: 840, y: 40, width: 200, height: 60, frameId: 'fb', text: 'Domain' },
  ] } });
  expect(added.ok()).toBeTruthy();
  await page.goto('/');
  const geometry = elements => {
    const { x, y, width, height, points } = elements.find(e => e.id === 'ax');
    return { x, y, width, height, points };
  };
  const before = geometry(await sync(page, request));
  // Record "Order flow" as saved at a real file, the way export does after writing it.
  const savedPath = join(mkdtempSync(join(tmpdir(), 'archdraw-shot-')), 'order-flow.excalidraw');
  writeFileSync(savedPath, '{}');
  const recorded = await request.post('/api/save-state', { data: { path: savedPath, frameIds: ['fa'] } });
  expect(recorded.ok()).toBeTruthy();
  const stateOf = async id => {
    const { drawings } = await (await request.get('/api/save-state')).json();
    return drawings.find(d => d.id === id).state;
  };
  expect(await stateOf('fa')).toBe('saved');
  for (let i = 0; i < 3; i++) {
    const shot = await request.post('/api/export/image', { data: { format: 'png' } });
    expect(shot.ok()).toBeTruthy();
    const after = geometry(await sync(page, request));
    expect(await stateOf('fa')).toBe('saved');
    expect(after).toEqual(before);
  }
});
