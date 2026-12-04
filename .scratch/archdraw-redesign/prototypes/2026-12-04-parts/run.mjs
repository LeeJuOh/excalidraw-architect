// THROWAWAY PROTOTYPE driver (proto-06). Drives the real canvas server (copied
// dist/server.js) and a copy of the real tab (frontend + refit hook) with
// Playwright: create part via REST, resize by dragging the handle, draw a user
// arrow onto it, wait for the overwrite sync, reload, export PNG/SVG.
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { decoGeometry, decoStyle } from './fe/src/utils/parts.mjs';

const P = path.dirname(new URL(import.meta.url).pathname);
const PORT = Number(process.argv[2]);
const ONLY = process.argv[3];
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = path.join(P, 'shots');
const OUT = path.join(P, 'out');

const api = async (method, url, body) => {
  const r = await fetch(BASE + url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json();
  if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${JSON.stringify(j)}`);
  return j;
};

const S = { strokeWidth: 1, fillStyle: 'solid', strokeColor: '#1e1e1e' };
const src = { id: 'src', type: 'rectangle', x: 40, y: 190, width: 200, height: 60, backgroundColor: '#ffffff', label: { text: 'order-api' }, ...S };
const src2 = { id: 'src2', type: 'rectangle', x: 40, y: 470, width: 200, height: 60, backgroundColor: '#ffffff', label: { text: 'billing' }, ...S };
const arrowTo = (id) => ({ id: 'arr', type: 'arrow', x: 0, y: 0, start: { id: 'src' }, end: { id }, endArrowhead: 'arrow', ...S });
const LABEL = 'orders\nDB · PostgreSQL';
const X = 400, Y = 180;

function cylinderSvg() {
  const w = 200, h = 76, ry = 10;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<path d="M1 ${ry} L1 ${h - ry} A99 ${ry - 1} 0 0 0 199 ${h - ry} L199 ${ry}" fill="#fff" stroke="#1e1e1e" stroke-width="1"/>` +
    `<ellipse cx="100" cy="${ry}" rx="99" ry="${ry - 1}" fill="#fff" stroke="#1e1e1e" stroke-width="1"/></svg>`;
}

function variants() {
  const bodyB = { id: 'pb', type: 'rectangle', x: X, y: Y, width: 200, height: 76, strokeColor: 'transparent', backgroundColor: 'transparent', strokeWidth: 1, fillStyle: 'solid', label: { text: LABEL, strokeColor: '#1e1e1e' }, customData: { archdrawPart: { kind: 'cylinder', role: 'body' } } };
  // "server-side" derivation: the same pure function the tab uses
  const decoB = { id: 'pb~deco', ...decoStyle(bodyB), ...decoGeometry(bodyB) };
  const bodyG = { ...bodyB, id: 'pg', groupIds: ['grp-g'] };
  const decoG = { id: 'pg~deco', ...decoStyle(bodyG), ...decoGeometry(bodyG), locked: false, groupIds: ['grp-g'] };
  // a: the deco line itself, standing alone, asked to carry label + binding
  const lineA = { id: 'pa', ...decoStyle(bodyB), ...decoGeometry(bodyB), locked: false, customData: undefined, label: { text: LABEL, strokeColor: '#1e1e1e' } };
  const bodyQ = { id: 'pq', type: 'rectangle', x: X, y: Y, width: 200, height: 64, backgroundColor: '#ffffff', label: { text: 'order-events\nqueue · Kafka' }, ...S, customData: { archdrawPart: { kind: 'queue', role: 'body' } } };
  const decoQ = { id: 'pq~deco', ...decoStyle(bodyQ), ...decoGeometry(bodyQ) };
  const g0 = ['grp-0'];
  const base0 = { ...S, backgroundColor: '#ffffff', groupIds: g0 };
  return [
    { name: 'v0-control-grouped8', click: 'c0-fill', main: 'c0-target', label: null, deco: null,
      els: [src, src2,
        { id: 'c0-bot', type: 'ellipse', x: X, y: Y + 56, width: 200, height: 20, ...base0 },
        { id: 'c0-fill', type: 'rectangle', x: X, y: Y + 10, width: 200, height: 56, ...base0, strokeColor: 'transparent' },
        { id: 'c0-l', type: 'line', x: X, y: Y + 10, points: [[0, 0], [0, 56]], ...base0 },
        { id: 'c0-r', type: 'line', x: X + 200, y: Y + 10, points: [[0, 0], [0, 56]], ...base0 },
        { id: 'c0-top', type: 'ellipse', x: X, y: Y, width: 200, height: 20, ...base0 },
        { id: 'c0-target', type: 'rectangle', x: X, y: Y, width: 200, height: 76, ...S, strokeColor: 'transparent', backgroundColor: 'transparent', groupIds: g0 },
        { id: 'c0-name', type: 'text', x: X + 14, y: Y + 24, text: 'orders', fontSize: 16, fontFamily: 6 },
        { id: 'c0-sub', type: 'text', x: X + 14, y: Y + 48, text: 'DB · PostgreSQL', fontSize: 14, fontFamily: 8, strokeColor: '#868e96' },
        arrowTo('c0-target')] },
    { name: 'va-closed-line', click: 'pa', main: 'pa', els: [src, src2, lineA, arrowTo('pa')] },
    { name: 'va2-line-label-only', click: 'pa', main: 'pa', els: [src, src2, lineA] },
    { name: 'va3-line-arrow-only', click: 'pa', main: 'pa', els: [src, src2, { ...lineA, label: undefined }, arrowTo('pa')] },
    { name: 'vb-rect-plus-derived-deco', click: 'pb', main: 'pb', deco: 'pb~deco', els: [src, src2, decoB, bodyB, arrowTo('pb')] },
    { name: 'vb-grouped-deco', click: 'pg', main: 'pg', deco: 'pg~deco', els: [src, src2, decoG, bodyG, arrowTo('pg')] },
    { name: 'vc-image-plus-text', click: 'pc', main: 'pc', files: [{ id: 'cylsvg', mimeType: 'image/svg+xml', dataURL: 'data:image/svg+xml;base64,' + Buffer.from(cylinderSvg()).toString('base64'), created: Date.now() }],
      els: [src, src2,
        { id: 'pc', type: 'image', x: X, y: Y, width: 200, height: 76, fileId: 'cylsvg', status: 'saved', scale: [1, 1], groupIds: ['grp-c'], strokeColor: 'transparent', backgroundColor: 'transparent' },
        { id: 'pc-label', type: 'text', x: X + 14, y: Y + 30, text: 'orders', fontSize: 16, fontFamily: 6, groupIds: ['grp-c'] },
        arrowTo('pc')] },
    { name: 'vq-queue-derived-deco', click: 'pq', main: 'pq', deco: 'pq~deco', els: [src, src2, bodyQ, decoQ, arrowTo('pq')] },
  ];
}

async function waitScene(page, n) {
  await page.waitForFunction((n) => {
    const a = window.__api; if (!a) return false;
    if (document.querySelector('.scene-load-status')) return false;
    return a.getSceneElements().length >= n;
  }, n, { timeout: 20000 });
  await page.waitForTimeout(600);
}

// scene -> viewport
async function toScreen(page, x, y) {
  return page.evaluate(([x, y]) => {
    const s = window.__api.getAppState();
    return { x: (x + s.scrollX) * s.zoom.value + s.offsetLeft, y: (y + s.scrollY) * s.zoom.value + s.offsetTop };
  }, [x, y]);
}

async function snapshot(page) {
  return page.evaluate(() => window.__api.getSceneElements().map(e => {
    const pts = e.points ? e.points.map(([px, py]) => [e.x + px, e.y + py]) : [[e.x, e.y], [e.x + e.width, e.y + e.height]];
    const bx = Math.min(...pts.map(p => p[0])), by = Math.min(...pts.map(p => p[1]));
    const bb = { bx, by, bw: Math.max(...pts.map(p => p[0])) - bx, bh: Math.max(...pts.map(p => p[1])) - by };
    return ({ ...bb,
    id: e.id, type: e.type, x: e.x, y: e.y, width: e.width, height: e.height, groupIds: e.groupIds, locked: e.locked,
    fontSize: e.fontSize, containerId: e.containerId, text: e.text, points: e.points?.length > 2 ? `${e.points.length}pts` : e.points,
    boundElements: e.boundElements, startBinding: e.startBinding?.elementId, endBinding: e.endBinding?.elementId,
    customData: e.customData, fileId: e.fileId, strokeWidth: e.strokeWidth,
  }); }));
}

const serverEls = async () => (await api('GET', '/api/elements')).elements;

function arrowEnd(a) { const p = a.points[a.points.length - 1]; return { x: a.x + p[0], y: a.y + p[1] }; }
function gapToBox(pt, b) { // distance from point to the box outline
  const dx = Math.max(b.x - pt.x, 0, pt.x - (b.x + b.width));
  const dy = Math.max(b.y - pt.y, 0, pt.y - (b.y + b.height));
  const outside = Math.hypot(dx, dy);
  if (outside > 0) return +outside.toFixed(1);
  return -Math.min(pt.x - b.x, b.x + b.width - pt.x, pt.y - b.y, b.y + b.height - pt.y).toFixed(1);
}

async function selectionBounds(page) {
  return page.evaluate(() => {
    const a = window.__api; const ids = a.getAppState().selectedElementIds;
    const sel = a.getSceneElements().filter(e => ids[e.id]);
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const e of sel) {
      const pts = e.points ? e.points.map(([px, py]) => [e.x + px, e.y + py]) : [[e.x, e.y], [e.x + e.width, e.y + e.height]];
      for (const [px, py] of pts) { x1 = Math.min(x1, px); y1 = Math.min(y1, py); x2 = Math.max(x2, px); y2 = Math.max(y2, py); }
    }
    return { ids: sel.map(e => e.id), x1, y1, x2, y2 };
  });
}

async function runVariant(browser, v) {
  const res = { name: v.name, notes: [] };
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' || /restore|lost|failed/i.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  try {
    await api('DELETE', '/api/elements/clear');
    if (v.files) await api('POST', '/api/files', { files: v.files });
    try { await api('POST', '/api/elements/batch', { elements: v.els }); }
    catch (e) { res.createError = e.message; return res; }
    res.serverAfterCreate = (await serverEls()).filter(e => e.id === v.main || e.id === 'arr').map(e => ({ id: e.id, x: e.x, y: e.y, w: e.width, h: e.height, end: e.end, pts: e.points?.length }));
    await page.goto(BASE + '/');
    try { await waitScene(page, v.els.length - 1); }
    catch (e) { res.loadError = 'scene never became ready: ' + (await page.locator('.scene-load-status').textContent().catch(() => '')); res.consoleErrors = errors; await page.screenshot({ path: path.join(SHOTS, `${v.name}-1-load-failed.png`) }); return res; }
    await page.screenshot({ path: path.join(SHOTS, `${v.name}-1-before.png`) });
    res.before = await snapshot(page);

    // select the part
    const sv = res.before.find(e => e.id === v.click);
    const c = await toScreen(page, sv.bx + sv.bw / 2, sv.by + sv.bh / 2);
    await page.mouse.click(c.x, c.y);
    await page.waitForTimeout(200);
    const sb = await selectionBounds(page);
    res.selected = sb.ids;
    // drag the south-east handle: +160 right, +100 down (non-uniform)
    const h = await toScreen(page, sb.x2, sb.y2);
    await page.mouse.move(h.x + 8, h.y + 8);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) { await page.mouse.move(h.x + 8 + 16 * i, h.y + 8 + 10 * i); await page.waitForTimeout(16); }
    await page.mouse.up();
    await page.waitForTimeout(2200); // auto-sync debounce is 1200ms
    await page.mouse.click(1000, 700); // deselect on empty canvas
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOTS, `${v.name}-2-after-resize.png`) });
    res.afterResize = await snapshot(page);
    const mainAfter = res.afterResize.find(e => e.id === v.main);
    const mainBefore = res.before.find(e => e.id === v.main);
    res.resized = { before: [mainBefore.width, mainBefore.height], after: [mainAfter.width, mainAfter.height] };
    const lab = (snap) => { const t = snap.find(e => e.type === 'text' && (e.containerId === v.main || e.id === 'pc-label' || e.id === 'c0-name')); return t && { fontSize: t.fontSize, x: +t.x.toFixed(1), y: +t.y.toFixed(1), w: +t.width.toFixed(1), containerId: t.containerId }; };
    res.labelBefore = lab(res.before); res.labelAfter = lab(res.afterResize);
    const geo = (snap) => snap.filter(e => e.type !== 'text' && e.type !== 'arrow' && !['src', 'src2'].includes(e.id)).map(e => `${e.id}:${e.type} ${e.width.toFixed(0)}x${e.height.toFixed(0)} @${e.x.toFixed(0)},${e.y.toFixed(0)}`);
    res.geoBefore = geo(res.before); res.geoAfter = geo(res.afterResize);

    // user draws an arrow from right of src2 to 6px outside the part's left edge (0.18 binds near the outline)
    const s2 = res.afterResize.find(e => e.id === 'src2');
    const from = await toScreen(page, s2.x + s2.width + 60, s2.y + s2.height / 2);
    const to = await toScreen(page, mainAfter.bx - 6, mainAfter.by + mainAfter.bh / 2);
    await page.mouse.click(1000, 700);
    await page.keyboard.press('a');
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 12, from.y + (to.y - from.y) * i / 12); await page.waitForTimeout(16); }
    await page.mouse.up();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(2200);
    const afterArrow = await snapshot(page);
    const userArrow = afterArrow.find(e => e.type === 'arrow' && e.id !== 'arr');
    res.userArrow = userArrow ? { start: userArrow.startBinding, end: userArrow.endBinding } : 'not created';
    const agentArrow = afterArrow.find(e => e.id === 'arr');
    res.agentArrow = agentArrow ? { start: agentArrow.startBinding, end: agentArrow.endBinding } : 'missing';

    // what the server holds after the overwrite sync
    const sEls = await serverEls();
    const sMain = sEls.find(e => e.id === v.main);
    const sArr = sEls.find(e => e.id === 'arr');
    res.server = {
      count: sEls.length,
      main: sMain && { w: sMain.width, h: sMain.height, customData: sMain.customData, boundElements: sMain.boundElements },
      deco: v.deco ? (() => { const d = sEls.find(e => e.id === v.deco); return d && { x: d.x, y: d.y, w: d.width, h: d.height, n: d.points.length }; })() : undefined,
      agentArrowEndGap: sArr && sMain ? gapToBox(arrowEnd(sArr), sMain) : null,
      agentArrowBinding: sArr && { start: sArr.startBinding?.elementId, end: sArr.endBinding?.elementId },
    };
    if (v.deco) {
      const d = sEls.find(e => e.id === v.deco);
      const want = decoGeometry(sMain);
      res.server.decoFitsBody = !!d && Math.abs(d.x - want.x) < 0.5 && Math.abs(d.y - want.y) < 0.5 && Math.abs(d.width - want.width) < 0.5 && Math.abs(d.height - want.height) < 0.5;
    }
    const label = sEls.find(e => e.type === 'text' && (e.containerId === v.main || e.id === 'pc-label' || e.id === 'c0-name'));
    res.server.label = label && { fontSize: label.fontSize, containerId: label.containerId, insideMain: sMain ? (label.x >= sMain.x - 1 && label.y >= sMain.y - 1 && label.x + label.width <= sMain.x + sMain.width + 1 && label.y + label.height <= sMain.y + sMain.height + 1) : null };

    // reload: synced elements go back through prepareServerScene
    await page.reload();
    try { await waitScene(page, 3); res.reload = 'ok'; }
    catch { res.reload = 'FAILED: ' + (await page.locator('.scene-load-status').textContent().catch(() => '')); }
    await page.screenshot({ path: path.join(SHOTS, `${v.name}-3-after-reload.png`) });
    const afterReload = await snapshot(page);
    const rMain = afterReload.find(e => e.id === v.main);
    res.afterReload = { count: afterReload.length, main: rMain && { w: rMain.width, h: rMain.height, customData: rMain.customData }, refitCount: await page.evaluate(() => window.__refitCount || 0) };

    // export through the tab (the real export_image_request path)
    for (const format of ['png', 'svg']) {
      try {
        const r = await api('POST', '/api/export/image', { format, background: true });
        const file = path.join(OUT, `${v.name}.${format}`);
        fs.writeFileSync(file, format === 'png' ? Buffer.from(r.data, 'base64') : r.data);
        res[`export_${format}`] = file;
      } catch (e) { res[`export_${format}`] = 'FAILED ' + e.message; }
    }
  } catch (e) {
    res.error = e.stack;
    await page.screenshot({ path: path.join(SHOTS, `${v.name}-error.png`) }).catch(() => {});
  } finally {
    res.consoleErrors = errors.slice(0, 8);
    await page.close();
  }
  return res;
}

// agent-side resize with a tab open: PUT on the body only
async function agentPut(browser) {
  const res = { name: 'agent-put-resize' };
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  const v = variants().find(v => v.name === 'vb-rect-plus-derived-deco');
  await api('DELETE', '/api/elements/clear');
  await api('POST', '/api/elements/batch', { elements: v.els });
  await page.goto(BASE + '/');
  await waitScene(page, 4);
  await api('PUT', '/api/elements/pb', { width: 320, height: 160 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(SHOTS, `agent-put-resize-tab.png`) });
  const sEls = await serverEls();
  const body = sEls.find(e => e.id === 'pb'), deco = sEls.find(e => e.id === 'pb~deco');
  const want = decoGeometry(body);
  res.serverBody = [body.width, body.height];
  res.serverDeco = [deco.width, deco.height];
  res.serverDecoFits = Math.abs(deco.height - want.height) < 0.5 && Math.abs(deco.width - want.width) < 0.5;
  const tab = await page.evaluate(() => { const d = window.__api.getSceneElements().find(e => e.id === 'pb~deco'); return [d.width, d.height]; });
  res.tabDeco = tab;
  await page.close();
  return res;
}

// user duplicates the body (Cmd+D), then deletes the original
async function lifecycle(browser) {
  const res = { name: 'vb-lifecycle' };
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  const v = variants().find(v => v.name === 'vb-rect-plus-derived-deco');
  await api('DELETE', '/api/elements/clear');
  await api('POST', '/api/elements/batch', { elements: v.els });
  await page.goto(BASE + '/');
  await waitScene(page, 4);
  const c = await toScreen(page, 500, 218);
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Meta+d');
  await page.waitForTimeout(600);
  const parts = () => page.evaluate(() => window.__api.getSceneElements().filter(e => e.customData?.archdrawPart).map(e => `${e.id}:${e.customData.archdrawPart.role}${e.customData.archdrawPart.bodyId ? '->' + e.customData.archdrawPart.bodyId : ''}`));
  res.afterDuplicate = await parts();
  await page.mouse.click(1000, 700);
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(2200);
  res.afterDeleteOriginal = await parts();
  res.serverAfterDelete = (await serverEls()).filter(e => e.customData?.archdrawPart).map(e => `${e.id}:${e.customData.archdrawPart.role}`);
  await page.screenshot({ path: path.join(SHOTS, 'vb-lifecycle-after-duplicate-delete.png') });
  await page.close();
  return res;
}

const browser = await chromium.launch();
const results = [];
try {
  for (const v of variants()) {
    if (ONLY && !v.name.startsWith(ONLY)) continue;
    const r = await runVariant(browser, v);
    const { before, afterResize, ...brief } = r; console.log(JSON.stringify(brief));
    results.push(r);
  }
  if (!ONLY || ONLY === 'life') { const r = await lifecycle(browser); console.log(JSON.stringify(r)); results.push(r); }
  if (!ONLY || ONLY === 'agent') { const r = await agentPut(browser); console.log(JSON.stringify(r)); results.push(r); }
} finally {
  await browser.close();
  fs.writeFileSync(path.join(OUT, `results${ONLY ? '-' + ONLY : ''}.json`), JSON.stringify(results, null, 1));
}
