import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';

// Probe, not a check. Draws a badge on a 200x60 box at each height, grouped
// and loose, reads the layout problems the write reports, lets the tab lay the
// scene out and sync it, and reads how tall the badge is then and how far its
// bottom edge lies inside the box it marks.

const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });
const S = { strokeColor: '#1e1e1e', strokeWidth: 1, fillStyle: 'solid', roughness: 1, backgroundColor: '#ffffff' };

for (const height of [28, 29, 30]) {
  test(`badge 96x${height}`, async ({ page, request }) => {
    expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
    const boxes = [
      { id: 'g', type: 'rectangle', x: 140, y: 220, width: 200, height: 60, text: 'Order API', groupIds: ['gg'], ...S },
      { id: 'u', type: 'rectangle', x: 540, y: 220, width: 200, height: 60, text: 'Order API', ...S }
    ];
    const badges = boxes.map(b => ({
      id: `${b.id}-badge`, type: 'rectangle', x: b.x + b.width - 96, y: b.y - height, width: 96, height,
      text: 'RISK · A', fontSize: 14, ...S, strokeColor: '#e67700', backgroundColor: '#fff3bf',
      ...(b.groupIds ? { groupIds: b.groupIds } : {})
    }));
    const created = await request.post('/api/elements/batch', { data: { elements: [...boxes, ...badges].map(prepareElement) } });
    expect(created.status()).toBe(200);
    console.log(`96x${height} write reports: ${JSON.stringify((await created.json()).layoutProblems ?? [])}`);
    await page.goto('/');
    await expect(syncButton(page)).toBeEnabled();
    const completed = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
    await syncButton(page).click();
    expect((await completed).ok()).toBeTruthy();
    const scene = (await (await request.get('/api/elements')).json()).elements;
    for (const b of boxes) {
      const box = scene.find(el => el.id === b.id);
      const badge = scene.find(el => el.id === `${b.id}-badge`);
      const inside = badge.y + badge.height - box.y;
      console.log(`96x${height} after the tab's sync, ${b.groupIds ? 'grouped' : 'loose'}: badge ${badge.width}x${badge.height} at y ${badge.y}, box top ${box.y}, badge bottom ${inside.toFixed(1)} px inside the box`);
    }
    // A later write to the box reports what the check now sees in the synced scene.
    for (const b of boxes) {
      const put = await request.put(`/api/elements/${b.id}-badge`, { data: { strokeColor: '#e67700' } });
      console.log(`96x${height} a later write to the ${b.groupIds ? 'grouped' : 'loose'} badge reports: ${JSON.stringify((await put.json()).layoutProblems ?? [])}`);
    }
  });
}
