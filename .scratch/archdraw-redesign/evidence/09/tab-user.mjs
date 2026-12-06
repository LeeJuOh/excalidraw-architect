// What a user does in the canvas tab, as real mouse and keyboard input on a
// Playwright page: write a text box, drag an element, draw a freehand stroke.
// Nothing here writes through REST or MCP, so the tab syncs the edit to the
// server the way it does for a person.

// Longer than the tab's 1200 ms autosync debounce.
const AUTOSYNC_WAIT_MS = 2500;
// Empty canvas below the toolbar's left edge: a click here selects nothing.
const FOCUS_SPOT = { x: 300, y: 160 };

export async function elementsOf(url) {
  return (await (await fetch(`${url}/api/elements`)).json()).elements;
}

const boundsOf = elements => {
  const xs = elements.flatMap(el => [el.x, el.x + (el.width || 0)]);
  const ys = elements.flatMap(el => [el.y, el.y + (el.height || 0)]);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
};

// Puts the given elements in view at a known zoom and scroll, and returns the
// function that turns a scene point into a page point.
export async function frameView(page, url, elements, margin = 160) {
  const { minX, minY, maxX, maxY } = boundsOf(elements);
  const size = page.viewportSize();
  const canvas = await page.locator('canvas.interactive').boundingBox();
  const zoom = Math.min(1, (canvas.width - 2 * margin) / (maxX - minX), (canvas.height - 2 * margin) / (maxY - minY));
  const offsetX = margin / zoom - minX;
  const offsetY = margin / zoom - minY;
  const response = await fetch(`${url}/api/viewport`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zoom, offsetX, offsetY })
  });
  if (!response.ok) throw new Error(`viewport: ${response.status} ${await response.text()}`);
  await page.waitForTimeout(500);
  // A click on the canvas corner gives it keyboard focus.
  await page.mouse.click(canvas.x + 5, canvas.y + canvas.height - 5);
  const toPage = (x, y) => ({ x: canvas.x + (x + offsetX) * zoom, y: canvas.y + (y + offsetY) * zoom });
  return { toPage, zoom, size };
}

// The text tool: click, type, leave the editor.
export async function writeTextBox(page, at, text) {
  // Keys reach the canvas only after it has focus.
  await page.keyboard.press('v');
  await page.mouse.click(FOCUS_SPOT.x, FOCUS_SPOT.y);
  await page.keyboard.press('t');
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(200);
  await page.keyboard.type(text, { delay: 5 });
  await page.keyboard.press('Escape');
  await page.keyboard.press('v');
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
}

// The selection tool: press on the element, drag, release.
export async function drag(page, from, to) {
  await page.keyboard.press('v');
  await page.mouse.click(FOCUS_SPOT.x, FOCUS_SPOT.y);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
}

// The freehand tool: one stroke through the given page points.
export async function freehand(page, points) {
  await page.keyboard.press('p');
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  for (const point of points.slice(1)) await page.mouse.move(point.x, point.y, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.press('v');
  await page.waitForTimeout(AUTOSYNC_WAIT_MS);
}

// A label is a bound text once the tab has synced, and `label.text` before.
export const labelOf = (elements, el) =>
  elements.find(t => t.type === 'text' && t.containerId === el.id)?.text ?? el.label?.text ?? el.text ?? '';
