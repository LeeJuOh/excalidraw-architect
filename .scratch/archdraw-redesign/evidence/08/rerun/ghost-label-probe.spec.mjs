import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';
// Probe: the agent draws a drawing, the tab shows it, the agent deletes the frame.
const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });
const S = { strokeColor: '#1e1e1e', strokeWidth: 1, fillStyle: 'solid', roughness: 1, backgroundColor: '#ffffff' };
for (const syncedFirst of [false, true]) {
  test(`agent deletes a frame, tab ${syncedFirst ? 'synced before' : 'never synced'}`, async ({ page, request }) => {
    expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
    const els = [
      { id: 'f', type: 'frame', name: 'first try', x: 0, y: 0 },
      { id: 'a', type: 'rectangle', frameId: 'f', x: 40, y: 80, width: 200, height: 60, text: 'orders', ...S },
      { id: 'b', type: 'rectangle', frameId: 'f', x: 440, y: 80, width: 200, height: 60, text: 'billing', ...S },
      { id: 'ab', type: 'arrow', frameId: 'f', x: 0, y: 0, startElementId: 'a', endElementId: 'b', endArrowhead: 'arrow', text: 'charge', ...S }
    ];
    expect((await request.post('/api/elements/batch', { data: { elements: els.map(prepareElement) } })).status()).toBe(200);
    await page.goto('/');
    await expect(syncButton(page)).toBeEnabled();
    if (syncedFirst) { const done = page.waitForResponse(r => r.url().endsWith('/api/elements/sync')); await syncButton(page).click(); await done; }
    const del = await request.delete('/api/elements/f');
    console.log('DELETE frame: HTTP', del.status(), '| server holds', (await (await request.get('/api/elements')).json()).elements.length, 'elements');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: process.env.OUT + `/ghost-${syncedFirst ? 'synced' : 'unsynced'}.png` });
    const done = page.waitForResponse(r => r.url().endsWith('/api/elements/sync'));
    await syncButton(page).click(); await done;
    const left = (await (await request.get('/api/elements')).json()).elements;
    console.log(`after the tab's next sync the server holds ${left.length}:`, JSON.stringify(left.map(e => [e.type, e.text ?? e.id])));
  });
}
