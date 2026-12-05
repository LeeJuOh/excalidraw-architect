import { test, expect } from '@playwright/test';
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
