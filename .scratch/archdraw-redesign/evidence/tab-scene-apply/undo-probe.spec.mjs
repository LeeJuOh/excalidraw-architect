import { test, expect } from '@playwright/test';
import { prepareElement } from '../../dist/core/normalize.js';
const syncButton = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });
const warning = page => page.getByRole('alert').filter({ hasText: 'Sync is paused' });
const S = { strokeWidth: 1, fillStyle: 'solid', roughness: 1, backgroundColor: '#ffffff' };
const scene = [
  { id: 'f', type: 'frame', name: 'Orders', x: 100, y: 100, width: 800, height: 300 },
  { id: 'orders', type: 'rectangle', x: 140, y: 220, width: 200, height: 60, frameId: 'f', text: 'orders', ...S },
  { id: 'billing', type: 'rectangle', x: 620, y: 220, width: 200, height: 60, frameId: 'f', text: 'billing', ...S },
  { id: 'paid', type: 'arrow', x: 0, y: 0, frameId: 'f', startElementId: 'orders', endElementId: 'billing', endArrowhead: 'arrow', text: 'pay', ...S },
];
const describe = els => els.map(el => `${el.id.length > 8 ? el.type + '-label' : el.id}:${el.frameId ?? '-'}`).sort().join(' ');
const all = async request => (await (await request.get('/api/elements')).json()).elements;
for (const agentWrites of [false, true]) {
  test(`select all, Delete, ${agentWrites ? 'agent writes, ' : ''}Undo`, async ({ page, request }) => {
    await request.post('/api/elements/sync', { data: { elements: [] } });
    await request.post('/api/elements/batch', { data: { elements: scene.map(prepareElement) } });
    await page.goto('/'); await expect(syncButton(page)).toBeEnabled();
    const errors = []; page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 120)); });
    await page.mouse.click(950, 750);
    let next = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
    await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Delete');
    await next; console.log('after Delete      server:', describe(await all(request)));
    if (agentWrites) {
      await request.post('/api/elements', { data: prepareElement({ id: 'later', type: 'rectangle', x: 300, y: 500, width: 200, height: 60, ...S }) });
      await page.waitForTimeout(800);
    }
    next = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST', { timeout: 5000 }).catch(() => null);
    await page.keyboard.press('ControlOrMeta+z');
    const r = await next; await page.waitForTimeout(300);
    console.log(`after Undo        server: ${describe(await all(request))}  (tab synced: ${!!r}, paused banner: ${await warning(page).count()}, sync enabled: ${await syncButton(page).isEnabled()})`);
    for (const e of errors) console.log('  console error:', e);
    await page.screenshot({ path: `${process.env.SHOTDIR}/undo-${agentWrites ? 'write' : 'plain'}.png` });
  });
}
