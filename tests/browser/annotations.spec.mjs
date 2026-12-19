import { writeFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const style = { strokeColor: '#1e1e1e', backgroundColor: '#dbe4ff', strokeWidth: 1, fillStyle: 'solid', roughness: 0 };
const orders = '주문 생성 · 주문 취소\nPOST /orders\nDELETE /orders/:id';
const scene = [
  { ...style, id: 'client', type: 'rectangle', x: 100, y: 300, width: 200, height: 80, label: { fontFamily: 6, text: '주문 화면' } },
  { ...style, id: 'auth', type: 'rectangle', x: 304, y: 226, width: 120, height: 66, label: { fontFamily: 6, text: '인증 서비스' } },
  { ...style, id: 'service', type: 'rectangle', x: 680, y: 300, width: 200, height: 80, label: { fontFamily: 6, text: '주문 서비스' }, change: 'CHANGED' },
  { id: 'calls', type: 'arrow', x: 308, y: 340, points: [[0, 0], [364, 0]], start: { id: 'client' }, end: { id: 'service' },
    endArrowhead: 'arrow', label: { fontFamily: 6, text: orders, fontSize: 14 }, change: [{ name: '주문 취소', kind: 'NEW' }] },
];

const sync = page => page.getByRole('button', { name: 'Sync to Backend', exact: true });
const boxes = (els, id) => els.filter(e => e.type === 'rectangle' && e.customData?.archdraw?.annotationOf === id);
const byId = (els, id) => els.find(e => e.id === id);

async function open(page, request, elements, wrapAfter) {
  expect((await request.post('/api/elements/sync', { data: { elements: [] } })).ok()).toBeTruthy();
  if (wrapAfter) await fitWrappedArrow(page, elements.find(el => el.label?.text.startsWith(wrapAfter)), wrapAfter);
  const response = await request.post('/api/elements/batch', { data: { elements } });
  expect(response.ok(), await response.text()).toBeTruthy();
  await page.goto('/');
  await expect(sync(page)).toBeEnabled();
  return page.locator('.excalidraw').boundingBox();
}

async function tabScene(page) {
  const sent = page.waitForRequest(r => r.url().endsWith('/api/elements/sync') && r.method() === 'POST');
  await sync(page).click();
  const request = await sent;
  expect((await request.response()).ok()).toBeTruthy();
  return request.postDataJSON().elements;
}

test('only cancellation gets a badge as the order service moves, resizes and comes closer', async ({ page, request }) => {
  const origin = await open(page, request, scene);
  const drag = async (x, y, dx, dy) => {
    await page.mouse.move(origin.x + x, origin.y + y);
    await page.mouse.down();
    await page.mouse.move(origin.x + x + dx, origin.y + y + dy, { steps: 12 });
    await page.mouse.up();
    await page.mouse.click(origin.x + 1080, origin.y + 600);
  };
  const inspect = async name => {
    const els = await tabScene(page);
    const service = byId(els, 'service');
    const label = els.find(e => e.containerId === 'calls');
    expect(label.originalText).toBe(orders);
    expect(els.filter(e => e.type === 'text' && e.text === 'NEW')).toHaveLength(1);
    expect(boxes(els, 'service')).toHaveLength(1);
    expect(boxes(els, 'service')[0]).toMatchObject({ x: service.x, y: service.y - 30, locked: true });
    expect(boxes(els, 'calls')).toHaveLength(1);
    const badge = boxes(els, 'calls')[0];
    expect(badge).toMatchObject({ width: 72, height: 30, locked: true, backgroundColor: '#d3f9d8' });
    const arrow = byId(els, 'calls');
    const mid = arrow.x + arrow.points.at(-1)[0] / 2;
    expect(arrow.endBinding.elementId).toBe('service');
    expect(arrow.endArrowhead).toBe('arrow');
    expect(arrow.x + arrow.points.at(-1)[0] - mid).toBeGreaterThan(label.width / 2 + 12);
    const offset = badge.x + badge.width / 2 - mid;
    expect(offset).toBeGreaterThan(30);
    expect(offset).toBeLessThan(40);
    if (process.env.BADGE_EVIDENCE) {
      const path = process.env.BADGE_EVIDENCE + '/' + name;
      writeFileSync(path + '.json', JSON.stringify(els, null, 2));
      await page.screenshot({ path: path + '.png', clip: { x: origin.x + 70, y: origin.y + 155, width: 1040, height: 345 } });
    }
    return { service, badge, label };
  };

  const initial = await inspect('initial');
  await drag(780, 340, 100, 0);
  const moved = await inspect('moved');
  expect(moved.service.x).toBeCloseTo(780, 0);
  expect(moved.badge.x - initial.badge.x).toBeCloseTo(50, 0);
  await page.mouse.click(origin.x + 880, origin.y + 340);
  await drag(988, 388, 80, 40);
  const resized = await inspect('resized');
  expect(resized.service.width).toBeCloseTo(280, -1);
  expect(resized.service.height).toBeCloseTo(120, -1);
  await drag(920, 360, -262, -20);
  const narrow = await inspect('narrow');
  expect(narrow.service.x).toBeCloseTo(518, 0);
  expect(narrow.badge.x).toBeLessThan(424);
  expect(narrow.badge.y + narrow.badge.height).toBeLessThanOrEqual(226);
  await page.reload();
  await expect(sync(page)).toBeEnabled();
  const restored = await inspect('reloaded');
  expect(restored.badge.x).toBeCloseTo(narrow.badge.x, 0);
  expect(restored.badge.y).toBeCloseTo(narrow.badge.y, 0);
});

test('a work-order arrow and a Korean label with wrapped contract lines keep separate marks', async ({ page, request }) => {
  const text = '주문 생성 · 주문 취소\n계약 확인을 위한 여러 줄의 한글 설명입니다\nDELETE /orders/:id';
  await open(page, request, [
    { id: 'order', type: 'arrow', x: 200, y: 240, points: [[0, 0], [300, 0]], change: 'REMOVED' },
    { id: 'api', type: 'arrow', x: 200, y: 520, points: [[0, 0], [236, 0]],
      label: { text, fontSize: 14, fontFamily: 6 }, change: [{ name: '주문 취소', kind: 'NEW' }] }
  ]);
  const els = await tabScene(page);
  const [order] = boxes(els, 'order');
  expect(order.x + order.width / 2).toBeCloseTo(350, 0);
  expect(order.y + order.height).toBeLessThan(240);
  const label = els.find(e => e.containerId === 'api');
  expect(label.originalText).toBe(text);
  expect(label.text.split('\n').length).toBeGreaterThan(3);
  const [badge] = boxes(els, 'api');
  expect(badge.y + badge.height).toBeLessThanOrEqual(520 - label.height / 2);
  expect(badge.x + badge.width / 2).toBeGreaterThan(348);
});

test('removing the operation in the tab never transfers its badge to another operation', async ({ page, request }) => {
  const origin = await open(page, request, scene);
  await page.mouse.click(origin.x + 350, origin.y + 340);
  await page.keyboard.press('Enter');
  const editor = page.locator('textarea.excalidraw-wysiwyg');
  await editor.fill('주문 생성\nPOST /orders');
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();
  const response = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  const els = await tabScene(page);
  expect(els.find(e => e.containerId === 'calls').originalText).toBe('주문 생성\nPOST /orders');
  expect(boxes(els, 'calls')).toHaveLength(0);
  expect((await (await response).json()).layoutProblems).toContainEqual({ kind: 'change_badge_overlap', id: 'calls' });
});

test('duplicate, delete and undo keep one badge per live box', async ({ page, request }) => {
  const origin = await open(page, request, [scene.find(e => e.id === 'service')]);
  await page.mouse.click(origin.x + 780, origin.y + 340);
  const check = async (key, count) => {
    const sent = page.waitForRequest(r => r.url().endsWith('/api/elements/sync') && r.method() === 'POST');
    await page.keyboard.press(key);
    const els = (await sent).postDataJSON().elements;
    const targets = els.filter(e => e.customData?.archdraw?.change);
    expect(targets).toHaveLength(count);
    expect(els.filter(e => e.type === 'rectangle' && e.customData?.archdraw?.annotationOf)).toHaveLength(count);
    for (const target of targets) expect(boxes(els, target.id)).toHaveLength(1);
  };
  await check('ControlOrMeta+d', 2);
  await check('Delete', 1);
  await check('ControlOrMeta+z', 2);
});

function operationArrow(id, y, text, ...names) {
  return { id, type: 'arrow', x: 200, y, points: [[0, 0], [220, 0]],
    label: { text, fontSize: 14, fontFamily: 6 }, change: names.map(name => ({ name, kind: 'NEW' })) };
}

// Hangul uses the system fallback. Leave half a syllable after the intended
// first line in the 70% of the arrow that Excalidraw gives its label.
async function fitWrappedArrow(page, arrow, firstLine) {
  await page.goto('/');
  await expect(sync(page)).toBeEnabled();
  const width = await page.evaluate(async line => {
    const font = '14px Nunito, Segoe UI Emoji';
    await document.fonts.load(font, line);
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = font;
    return (ctx.measureText(line).width + ctx.measureText('주').width / 2) / 0.7;
  }, firstLine);
  await page.goto('about:blank');
  arrow.x = 310 - width / 2;
  arrow.points[1][0] = width;
}

test('a change must name one whole operation without its step number', async ({ request }) => {
  for (const arrow of [
    operationArrow('pair', 240, '주문 생성 · 주문 취소', '주문 생성 · 주문 취소'),
    operationArrow('step', 240, '1. 결제 요청', '1. 결제 요청', '결제 요청'),
    operationArrow('repeat', 240, '1. 주문 · 주문', '주문')
  ]) {
    const response = await request.post('/api/elements/batch', { data: { elements: [arrow] } });
    expect(response.status(), arrow.id).toBe(400);
    expect((await response.json()).error).toContain(arrow.id);
  }
});

test('an operation keeps its own badge when another name starts with the same word', async ({ page, request }) => {
  await open(page, request, [
    operationArrow('step', 240, '1. 주문 · 주문 취소', '주문'),
    operationArrow('wrapped', 520, '주문 취소 내역을 확인하기 · 주문', '주문')
  ], '주문 취소 내역을 확인하기 ·');
  const els = await tabScene(page);
  const [step] = boxes(els, 'step');
  expect(step.x + step.width / 2).toBeCloseTo(286, 0);
  expect(els.find(e => e.containerId === 'wrapped').text).toMatch(/\n주문$/);
  const [wrapped] = boxes(els, 'wrapped');
  expect(wrapped.x + wrapped.width / 2).toBeCloseTo(310, 0);
});

test('a split operation reports its arrow even if the contract repeats its name', async ({ page, request }) => {
  await open(page, request, [
    operationArrow('split', 240, '주문 상태 조회 · 주문 취소하기\n① 주문 취소하기', '주문 취소하기')
  ], '주문 상태 조회 · 주문 취소');
  const response = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  const els = await tabScene(page);
  expect(els.find(e => e.containerId === 'split').text).toMatch(/주문 취소\n하기\n① 주문 취소하기$/);
  expect(boxes(els, 'split')).toHaveLength(0);
  expect((await (await response).json()).layoutProblems).toContainEqual({ kind: 'change_badge_overlap', id: 'split' });
});

test('wrapped operations with overlapping badge positions keep both badges and report the arrow', async ({ page, request }) => {
  await open(page, request, [
    operationArrow('both', 240, '주문 취소 내역을 확인하기 · 주문', '주문 취소 내역을 확인하기', '주문')
  ], '주문 취소 내역을 확인하기 ·');
  const response = page.waitForResponse(r => r.url().endsWith('/api/elements/sync') && r.request().method() === 'POST');
  const els = await tabScene(page);
  expect(els.find(e => e.containerId === 'both').text).toMatch(/\n주문$/);
  const badges = boxes(els, 'both');
  expect(badges).toHaveLength(2);
  expect(Math.abs(badges[0].y - badges[1].y)).toBeGreaterThanOrEqual(badges[0].height);
  expect((await (await response).json()).layoutProblems).toContainEqual({ kind: 'change_badge_overlap', id: 'both' });
});
