import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
import { twoFrameScene, overlappingFramesScene, arrowAcrossFramesScene } from './fixtures.mjs';

// Every export waits out the server's 3 s window for other tabs to answer.
test.setTimeout(60000);

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });

async function exportImage(request, data) {
  const response = await request.post('/api/export/image', { data, timeout: 40000 });
  expect(response.ok(), await response.text()).toBeTruthy();
  return (await response.json()).data;
}

function pngSize(base64) {
  const bytes = Buffer.from(base64, 'base64');
  expect(bytes.toString('latin1', 12, 16)).toBe('IHDR');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

// Pixels darker than near-white inside [x, y, width, height] of a PNG.
function inkIn(page, base64, [x, y, width, height]) {
  return page.evaluate(async ({ base64, x, y, width, height }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(x, y, width, height).data;
    let ink = 0;
    for (let i = 0; i < pixels.length; i += 4) if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 250) ink++;
    return ink;
  }, { base64, x, y, width, height });
}

async function loadScene(page, request, elements) {
  const seeded = await request.post('/api/elements/sync', { data: { elements } });
  expect(seeded.ok()).toBeTruthy();
  await page.reload();
  await expect(syncButton(page)).toBeEnabled();
}

test.beforeEach(async ({ page, request }) => {
  const seeded = await request.post('/api/elements/sync', { data: { elements: twoFrameScene() } });
  expect(seeded.ok()).toBeTruthy();
  await page.goto('/');
  await expect(syncButton(page)).toBeEnabled();
});

test('one frame exports alone, at the size of that frame', async ({ request }) => {
  expect(pngSize(await exportImage(request, { format: 'png', frame: 'Frame A' }))).toEqual({ width: 600, height: 300 });
  const svg = await exportImage(request, { format: 'svg', frame: 'Frame A' });
  expect(svg).toContain('Alpha only');
  expect(svg).not.toContain('Bravo only');
});

test('without a frame the image still holds both frames', async ({ request }) => {
  const svg = await exportImage(request, { format: 'svg' });
  expect(svg).toContain('Alpha only');
  expect(svg).toContain('Bravo only');
  expect(pngSize(await exportImage(request, { format: 'png' }))).not.toEqual({ width: 600, height: 300 });
});

test('a frame leaves out the label of a box in an overlapping frame', async ({ page, request }) => {
  await loadScene(page, request, overlappingFramesScene());
  const svg = await exportImage(request, { format: 'svg', frame: 'Frame A' });
  expect(svg).toContain('Alpha box');
  expect(svg).not.toContain('Bravo box');
  const png = await exportImage(request, { format: 'png', frame: 'Frame A' });
  expect(await inkIn(page, png, [40, 40, 160, 60])).toBeGreaterThan(0);
  expect(await inkIn(page, png, [420, 180, 180, 120])).toBe(0);
});

test('a frame leaves out the label of an arrow from another frame', async ({ page, request }) => {
  await loadScene(page, request, arrowAcrossFramesScene());
  const svg = await exportImage(request, { format: 'svg', frame: 'Frame B' });
  expect(svg).toContain('Bravo box');
  expect(svg).not.toContain('Arrow label');
  const png = await exportImage(request, { format: 'png', frame: 'Frame B' });
  expect(await inkIn(page, png, [350, 120, 160, 60])).toBeGreaterThan(0);
  expect(await inkIn(page, png, [0, 0, 300, 300])).toBe(0);
});

const summary = 'Cannot recover saved cards';
const detail = 'DeleteCards.ts line 42';

// Opening a file can discard unknown fields. Check the embedded drawing before
// Excalidraw normalizes it, too.
function embeddedDrawing(format, file) {
  let payload;
  if (format === 'svg') {
    const encoded = file.toString().match(/<!-- payload-start -->(.+?)<!-- payload-end -->/);
    expect(encoded, 'SVG has an embedded drawing').toBeTruthy();
    payload = Buffer.from(encoded[1], 'base64').toString('latin1');
  } else {
    const marker = 'tEXtapplication/vnd.excalidraw+json\0';
    const chunk = file.indexOf(marker);
    expect(chunk, 'PNG has an embedded drawing').toBeGreaterThan(0);
    payload = file.toString('latin1', chunk + marker.length, chunk + 4 + file.readUInt32BE(chunk - 4));
  }
  return inflateSync(Buffer.from(JSON.parse(payload).encoded, 'latin1')).toString();
}

async function downloadImage(page, format) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export to ' + format.toUpperCase() }).click();
  return readFile(await (await pending).path());
}

async function reopenImage(page, request, { format, file, frame }, replaceOriginal) {
  const first = page.getByText('Frame A', { exact: true });
  if (!replaceOriginal) {
    expect((await request.delete('/api/elements/clear')).ok()).toBeTruthy();
    await expect(first).toHaveCount(0);
  }
  await page.getByTestId('main-menu-trigger').click();
  const choosing = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  if (replaceOriginal) await page.getByRole('button', { name: 'Load from file', exact: true }).click();
  await (await choosing).setFiles({
    name: 'cards.excalidraw.' + format, mimeType: format === 'png' ? 'image/png' : 'image/svg+xml', buffer: file,
  });
  await expect(first).toBeVisible();
  await expect(page.getByText('Frame B', { exact: true })).toHaveCount(frame ? 0 : 1);
  await expect(page.getByRole('button', { name: /risk details/ })).toHaveCount(0);
  const sent = page.waitForRequest('**/api/elements/sync');
  await syncButton(page).click();
  const sync = await sent;
  expect((await sync.response()).ok()).toBeTruthy();
  const { elements } = sync.postDataJSON();
  expect(elements.filter(el => el.text === summary)).toHaveLength(1);
  expect(JSON.stringify(elements)).not.toContain(detail);
  if (replaceOriginal) {
    await page.reload();
    await expect(syncButton(page)).toBeEnabled();
    await expect(page.getByRole('button', { name: /risk details/ })).toHaveCount(0);
  }
}

for (const expanded of [false, true]) {
  test(`embedded images retain only the risk summary when details are ${expanded ? 'open' : 'closed'}`, async ({ page, request }) => {
    // Use Chromium's file input and downloads instead of OS picker dialogs.
    await page.addInitScript(() => {
      delete window.showOpenFilePicker;
      delete window.showSaveFilePicker;
    });
    const frames = twoFrameScene().map(el => ({ ...el, x: el.x + 50, y: el.y + 180 }));
    expect((await request.post('/api/elements/sync', { data: { elements: frames } })).ok()).toBeTruthy();
    const store = { id: 'store', type: 'rectangle', frameId: 'frame-a', x: 200, y: 350, width: 150, height: 80,
      risk: summary, riskDetail: detail };
    const added = await request.post('/api/elements/batch', { data: { elements: [store] } });
    expect(added.ok(), await added.text()).toBeTruthy();
    await page.reload();
    await expect(syncButton(page)).toBeEnabled();
    const toggle = page.getByRole('button', { name: /risk details/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    if (expanded) await toggle.click();
    await expect(page.getByText(detail)).toBeVisible({ visible: expanded });

    const images = [];
    for (const frame of [undefined, 'Frame A']) {
      if (frame) await page.getByText(frame, { exact: true }).click();
      await page.getByTestId('main-menu-trigger').click();
      await page.getByRole('button', { name: 'Export image...' }).click();
      await page.getByRole('checkbox', { name: 'Embed scene' }).check();
      if (frame) await expect(page.getByRole('checkbox', { name: 'Only selected' })).toBeChecked();
      for (const format of ['png', 'svg']) {
        images.push({ source: 'browser', format, frame, file: await downloadImage(page, format) });
      }
      await page.getByRole('dialog').click({ position: { x: 2, y: 2 } });
      await expect(page.getByRole('dialog')).toBeHidden();
      await Promise.all(['png', 'svg'].map(async format => {
        const data = await exportImage(request, { frame, format });
        images.push({ source: 'tool', format, frame, file: Buffer.from(data, format === 'png' ? 'base64' : 'utf8') });
      }));
      await expect(toggle).toHaveAttribute('aria-expanded', String(expanded));
      await expect(page.getByText(detail)).toBeVisible({ visible: expanded });
    }
    for (const image of images) {
      const { source, frame, format, file } = image;
      await test.step(`${source} / ${frame ?? 'canvas'} / ${format}`, async () => {
        expect(embeddedDrawing(format, file)).not.toContain(detail);
        if (format === 'svg') {
          expect(file.toString()).toContain(summary);
          expect(file.toString()).not.toContain(detail);
        } else {
          // To the right of the badge, clear of the store below it.
          const area = frame ? [308, 144, 180, 22] : [318, 174, 180, 22];
          expect(await inkIn(page, file.toString('base64'), area)).toBeGreaterThan(0);
        }
        await reopenImage(page, request, image, image === images[0]);
      });
    }
  });
}
