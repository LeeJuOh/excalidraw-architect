import { test, expect } from '@playwright/test';
import { twoFrameScene } from './fixtures.mjs';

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
