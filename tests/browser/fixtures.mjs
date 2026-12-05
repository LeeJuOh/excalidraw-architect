// Issue #109's native frame shape: no skeleton-only `children` property.
const base = {
  x: 0, y: 0, width: 400, height: 300,
  strokeColor: '#1971c2', backgroundColor: 'transparent', version: 1,
  versionNonce: 1, isDeleted: false, groupIds: [], frameId: null, seed: 1,
  updated: 1, angle: 0, fillStyle: 'solid', link: null, locked: false,
  opacity: 100, roughness: 1, roundness: null, strokeStyle: 'solid', strokeWidth: 2,
};

export function frameScene() {
  return [
    { ...base, id: 'frame-repro-1', type: 'frame', name: 'repro-frame', index: 'a0' },
    ...['Hello inside frame', 'Second text inside frame'].map((text, i) => ({
      ...base, id: `text-repro-${i + 1}`, type: 'text', x: 20, y: 30 + 60 * i,
      width: 220, height: 24, text, originalText: text, fontSize: 18, fontFamily: 5,
      textAlign: 'left', verticalAlign: 'top', containerId: null, boundElements: null,
      autoResize: true, lineHeight: 1.3, frameId: 'frame-repro-1', index: `a${i + 1}`,
    })),
  ];
}

// Two drawings of different sizes, side by side, each holding one text.
export function twoFrameScene() {
  const frame = (id, name, x, width, height) => ({ ...base, id, type: 'frame', name, x, width, height });
  const text = (id, frameId, x, value) => ({
    ...base, id, type: 'text', x, y: 60, width: 160, height: 24, text: value, originalText: value,
    fontSize: 18, fontFamily: 5, textAlign: 'left', verticalAlign: 'top', containerId: null,
    boundElements: null, autoResize: true, lineHeight: 1.3, frameId,
  });
  return [
    frame('frame-a', 'Frame A', 0, 600, 300),
    text('text-a', 'frame-a', 60, 'Alpha only'),
    frame('frame-b', 'Frame B', 700, 400, 200),
    text('text-b', 'frame-b', 760, 'Bravo only'),
  ].map((element, i) => ({ ...element, index: `a${i}` }));
}

// The tab makes each box's label from `label`, and Excalidraw 0.18.1 leaves the
// label's frameId null. Frame B overlaps Frame A, as after the server grows a
// frame or the user drags one, so Bravo's label lies inside Frame A.
export function overlappingFramesScene() {
  return [
    { ...base, id: 'frame-a', type: 'frame', name: 'Frame A', x: 0, width: 600 },
    { ...base, id: 'box-a', type: 'rectangle', x: 40, y: 40, width: 160, height: 60, frameId: 'frame-a', label: { text: 'Alpha box' } },
    { ...base, id: 'frame-b', type: 'frame', name: 'Frame B', x: 420, width: 600 },
    { ...base, id: 'box-b', type: 'rectangle', x: 440, y: 200, width: 160, height: 60, frameId: 'frame-b', label: { text: 'Bravo box' } },
  ].map((element, i) => ({ ...element, index: `a${i}` }));
}

// Apart frames, with an arrow of Frame A whose label lies inside Frame B.
export function arrowAcrossFramesScene() {
  return [
    { ...base, id: 'frame-a', type: 'frame', name: 'Frame A', x: 0, width: 300 },
    { ...base, id: 'box-a', type: 'rectangle', x: 40, y: 120, width: 160, height: 60, frameId: 'frame-a', label: { text: 'Alpha box' } },
    { ...base, id: 'frame-b', type: 'frame', name: 'Frame B', x: 350, width: 600 },
    { ...base, id: 'box-b', type: 'rectangle', x: 700, y: 120, width: 160, height: 60, frameId: 'frame-b', label: { text: 'Bravo box' } },
    { ...base, id: 'arrow-x', type: 'arrow', x: 200, y: 150, width: 500, height: 0, points: [[0, 0], [500, 0]], frameId: 'frame-a',
      startBinding: { elementId: 'box-a', focus: 0, gap: 1 }, endBinding: { elementId: 'box-b', focus: 0, gap: 1 },
      endArrowhead: 'arrow', startArrowhead: null, label: { text: 'Arrow label' } },
  ].map((element, i) => ({ ...element, index: `a${i}` }));
}

export function mixedScene() {
  return [
    { ...base, id: 'shape', type: 'rectangle', x: 450, width: 140, height: 80,
      boundElements: [{ id: 'label', type: 'text' }, { id: 'arrow', type: 'arrow' }] },
    { ...base, id: 'label', type: 'text', text: 'Bound label', originalText: 'Bound label',
      x: 460, y: 30, width: 120, height: 25, fontSize: 20, fontFamily: 5,
      textAlign: 'center', verticalAlign: 'middle', containerId: 'shape', autoResize: false, lineHeight: 1.25 },
    { ...base, id: 'image', type: 'image', x: 650, width: 30, height: 30,
      fileId: 'pixel', status: 'saved', scale: [1, 1] },
    ...frameScene(),
    { ...base, id: 'freehand', type: 'freedraw', x: 500, y: 150, width: 40, height: 20,
      points: [[0, 0], [20, 20], [40, 0]], pressures: [0.5, 0.5, 0.5], simulatePressure: false },
    { ...base, id: 'arrow', type: 'arrow', x: 591, y: 40, width: 80, height: 0,
      points: [[0, 0], [80, 0]], startBinding: { elementId: 'shape', focus: 0, gap: 1 },
      endBinding: null, endArrowhead: 'arrow', startArrowhead: null },
    { id: 'shorthand', type: 'rectangle', x: 450, y: 220, label: { text: 'Agent label' } },
  ].map((element, i) => ({ ...element, index: `a${i}` }));
}

export const pixelFile = {
  id: 'pixel', mimeType: 'image/png', created: 1,
  dataURL: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
};
