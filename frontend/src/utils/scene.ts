import { convertToExcalidrawElements, newElementWith, restoreElements } from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import { planAnnotations } from '../../../src/core/annotations'
import { absolutePoints, isCurved, labelAnchor } from '../../../src/core/arrow-path'
import { BODY_HIT_FILL, partOf, planIsEmpty, planParts, tabBodyFill, type Decoration } from '../../../src/core/parts'

export interface ServerElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  backgroundColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  roughness?: number;
  opacity?: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string | number;
  label?: {
    text: string;
    fontFamily?: number;
    fontSize?: number;
    strokeColor?: string;
  };
  riskDetail?: string;
  customData?: ExcalidrawElement['customData'];
  createdAt?: string;
  updatedAt?: string;
  version?: number;
  syncedAt?: string;
  source?: string;
  syncTimestamp?: string;
  boundElements?: readonly any[] | null;
  containerId?: string | null;
  locked?: boolean;
  // Arrow element binding
  start?: { id: string };
  end?: { id: string };
  strokeStyle?: string;
  endArrowhead?: string;
  startArrowhead?: string;
  // Image element fields
  fileId?: string;
  status?: string;
  scale?: [number, number];
  angle?: number;
  link?: string | null;
  frameId?: string | null;
  name?: string | null;
}

// Duplication copies customData. A symbol survives that in-memory copy,
// but JSON omits it from embedded scenes and the clipboard.
export const markRiskSource = <T extends Pick<ExcalidrawElement, 'id' | 'customData'>>(el: T): T => ({
  ...el,
  customData: { ...el.customData, archdraw: { ...el.customData?.archdraw, riskSource: Symbol(el.id) } }
})

export const riskSourceOf = (el: ExcalidrawElement): string | undefined => {
  const source = el.customData?.archdraw?.riskSource
  return typeof source === 'symbol' ? source.description : undefined
}

const cleanElementForExcalidraw = (element: ServerElement): Partial<ExcalidrawElement> => {
  const {
    createdAt,
    updatedAt,
    syncedAt,
    source,
    syncTimestamp,
    riskDetail,
    ...cleanElement
  } = element;
  return (riskDetail ? markRiskSource(cleanElement) : cleanElement) as Partial<ExcalidrawElement>;
}

// Helper function to validate and fix element binding data
const validateAndFixBindings = (elements: Partial<ExcalidrawElement>[]): Partial<ExcalidrawElement>[] => {
  const elementMap = new Map(elements.map(el => [el.id!, el]));

  return elements.map(element => {
    const fixedElement = { ...element };

    // Validate and fix boundElements
    if (fixedElement.boundElements) {
      if (Array.isArray(fixedElement.boundElements)) {
        fixedElement.boundElements = fixedElement.boundElements.filter((binding: any) => {
          // Ensure binding has required properties
          if (!binding || typeof binding !== 'object') return false;
          if (!binding.id || !binding.type) return false;

          // Ensure the referenced element exists
          const referencedElement = elementMap.get(binding.id);
          if (!referencedElement) return false;

          // Validate binding type
          if (!['text', 'arrow'].includes(binding.type)) return false;

          return true;
        });

        // Remove boundElements if empty
        if (fixedElement.boundElements.length === 0) {
          fixedElement.boundElements = null;
        }
      } else {
        // Invalid boundElements format, set to null
        fixedElement.boundElements = null;
      }
    }

    // Validate and fix containerId
    if (fixedElement.type === 'text' && fixedElement.containerId) {
      const containerElement = elementMap.get(fixedElement.containerId);
      if (!containerElement) {
        // Container doesn't exist, remove containerId
        fixedElement.containerId = null;
      }
    }

    return fixedElement;
  });
}

const isImageElement = (element: Partial<ExcalidrawElement>): boolean => {
  return element.type === 'image'
}

const isFreedrawElement = (element: Partial<ExcalidrawElement>): boolean => {
  return element.type === 'freedraw'
}

// The skeleton converter measures a text again and reads its x, y as the point
// its alignment hangs from (Excalidraw's getTextElementPositionOffsets). A text
// Excalidraw already laid out keeps x, y as its top left, so it goes in at
// that point: unchanged, it comes back where it was; rewritten, it keeps its
// centre. A text with no size already has its x, y at that point.
const atAlignmentPoint = (element: Partial<ExcalidrawElement>): Partial<ExcalidrawElement> => {
  if (element.type !== 'text' || !element.width || !element.height) return element
  const { textAlign, verticalAlign } = element as Partial<Extract<ExcalidrawElement, { type: 'text' }>>
  return {
    ...element,
    x: element.x! + (textAlign === 'center' ? element.width / 2 : textAlign === 'right' ? element.width : 0),
    y: element.y! + (verticalAlign === 'middle' ? element.height / 2 : 0),
  }
}

// The server's version of an element over the tab's. A text the server holds
// with no size has its x, y at its alignment point, so the tab's size, which
// goes with the tab's x, y, is left out. A frame the tab deleted comes back
// as the server holds it.
const mergeServerElement = (
  element: Partial<ExcalidrawElement>,
  incoming: Partial<ExcalidrawElement>
): Partial<ExcalidrawElement> => {
  if (element.isDeleted) return incoming
  const { customData: _previousData, ...previous } = element
  if (incoming.type !== 'text' || incoming.width) return { ...previous, ...incoming }
  const { width: _width, height: _height, ...unsized } = previous
  return { ...unsized, ...incoming }
}

// Whether the server's box or arrow is another size than the tab's. The server
// gives an arrow by its points.
const isResized = (element: Partial<ExcalidrawElement>, incoming: Partial<ExcalidrawElement>): boolean => {
  if (element.type !== 'arrow') return element.width !== incoming.width || element.height !== incoming.height
  const span = (el: Partial<ExcalidrawElement>) => {
    const xs = ((el as { points?: readonly (readonly number[])[] }).points ?? []).map(point => point[0]!)
    return Math.max(...xs) - Math.min(...xs)
  }
  return span(element) !== span(incoming)
}

// Excalidraw's space between a label and the edge of its box.
const LABEL_PADDING = 5

type BoundText = Extract<ExcalidrawElement, { type: 'text' }>

// Without originalText, which the converter would show instead of new words.
const asLabel = ({ originalText, ...text }: BoundText) => ({ ...text, text: originalText })

// Whether a label's lines are its originalText wrapped, tried at the label's
// own width. The words may be newer than originalText, and then wrapping
// originalText again would bring the old words back.
const isWrapOfOriginal = (text: BoundText): boolean => {
  if (!text.autoResize || !text.originalText) return false
  const [, label] = convertToExcalidrawElements([{
    type: 'rectangle', x: 0, y: 0, width: text.width + 2 * LABEL_PADDING + 0.01, height: text.height, label: asLabel(text)
  }] as Parameters<typeof convertToExcalidrawElements>[0])
  return (label as BoundText).text === text.text
}

// The converter wraps only a `label`, so a box or arrow of a new size takes its
// text back as one. Without this the lines stay as wrapped for the old size.
const withLabelsToWrap = (
  elements: Partial<ExcalidrawElement>[], resized: ReadonlySet<string>
): Partial<ExcalidrawElement>[] => {
  const texts = new Map<string, BoundText>()
  for (const el of elements as BoundText[]) {
    if (el.type === 'text' && el.containerId && resized.has(el.containerId) && isWrapOfOriginal(el)) texts.set(el.containerId, el)
  }
  if (!texts.size) return elements
  return elements.flatMap(el => {
    if (el.type === 'text' && el.containerId && texts.get(el.containerId) === el) return []
    const text = texts.get(el.id!)
    if (!text) return [el]
    return [{
      ...el,
      label: { ...asLabel(text), ...(el as { label?: object }).label },
      boundElements: (el.boundElements ?? []).filter(bound => bound.id !== text.id)
    }]
  })
}

export type ServerSceneUpdate =
  | { type: 'replace'; elements: ServerElement[]; files?: Record<string, unknown> }
  | { type: 'merge'; elements: ServerElement[] }
  | { type: 'delete'; id: string }

export const mergeServerScene = (
  scene: readonly ExcalidrawElement[], update: ServerSceneUpdate
): Partial<ExcalidrawElement>[] => {
  if (update.type === 'replace') return update.elements.map(cleanElementForExcalidraw)
  const current = withDeletedFrames(scene)
  // A label goes with its box or arrow. The server cannot name a label this
  // tab made and has not synced.
  if (update.type === 'delete') {
    return current.filter(el => el.id !== update.id && !(el.type === 'text' && el.containerId === update.id))
  }
  const incoming = new Map(update.elements.map(el => [el.id, cleanElementForExcalidraw(el)]))
  const resized = new Set<string>()
  const merged = current.map(el => {
    const next = incoming.get(el.id)
    if (!next) return el
    incoming.delete(el.id)
    // Excalidraw does not wrap in a shape too narrow for the padding. A diamond
    // has half its width for its label.
    const hasRoom = next.type === 'arrow' || (next.width ?? 0) > 4 * LABEL_PADDING
    if (hasRoom && isResized(el, next)) resized.add(el.id)
    return mergeServerElement(el, next)
  })
  return withLabelsToWrap(merged, resized).concat([...incoming.values()])
}

const isShapeContainerType = (type: string | undefined): boolean => {
  return type === 'rectangle' || type === 'ellipse' || type === 'diamond'
}

const recenterBoundTextElements = (
  elements: Partial<ExcalidrawElement>[]
): Partial<ExcalidrawElement>[] => {
  const elementMap = new Map(elements.map((el) => [el.id, el]))

  return elements.map((element) => {
    if (element.type !== 'text' || !element.containerId) {
      return element
    }

    const textElement = element as ExcalidrawElement & { type: 'text'; containerId: string; autoResize?: boolean }
    const container = elementMap.get(textElement.containerId) as (ExcalidrawElement & { x: number; y: number; width: number; height: number }) | undefined
    // The canvas draws an arrow's label at the arrow's middle whatever the
    // label's x, y are, but exports and syncs read them. The server moves an
    // arrow without the label only this tab has.
    if (container?.type === 'arrow' && textElement.width && textElement.height) {
      const points = absolutePoints(container)
      if (points.length < 2) return element
      const [x, y] = labelAnchor(points, isCurved(container, points))
      return { ...element, x: x - textElement.width / 2, y: y - textElement.height / 2 }
    }
    if (!container || !isShapeContainerType(container.type)) {
      return element
    }

    if (textElement.autoResize === false) {
      return element
    }

    if (
      typeof container.x !== 'number' ||
      typeof container.y !== 'number' ||
      typeof container.width !== 'number' ||
      typeof container.height !== 'number' ||
      typeof textElement.width !== 'number' ||
      typeof textElement.height !== 'number'
    ) {
      return element
    }

    return {
      ...element,
      x: container.x + (container.width - textElement.width) / 2,
      y: container.y + (container.height - textElement.height) / 2,
    }
  })
}

const normalizeImageElement = (element: Partial<ExcalidrawElement>): Partial<ExcalidrawElement> => {
  const img = element as any
  return {
    ...img,
    angle: img.angle || 0,
    strokeColor: img.strokeColor || 'transparent',
    backgroundColor: img.backgroundColor || 'transparent',
    fillStyle: img.fillStyle || 'solid',
    strokeWidth: img.strokeWidth || 1,
    strokeStyle: img.strokeStyle || 'solid',
    roughness: img.roughness ?? 0,
    opacity: img.opacity ?? 100,
    groupIds: img.groupIds || [],
    roundness: null,
    seed: img.seed || Math.floor(Math.random() * 1000000),
    version: img.version || 1,
    versionNonce: img.versionNonce || Math.floor(Math.random() * 1000000),
    isDeleted: img.isDeleted ?? false,
    boundElements: img.boundElements || null,
    link: img.link || null,
    locked: img.locked || false,
    status: img.status || 'saved',
    fileId: img.fileId,
    scale: img.scale || [1, 1],
  }
}

const normalizeFreedrawElement = (element: Partial<ExcalidrawElement>): Partial<ExcalidrawElement> => {
  const freedraw = element as any
  return {
    ...freedraw,
    angle: freedraw.angle || 0,
    backgroundColor: freedraw.backgroundColor || 'transparent',
    fillStyle: freedraw.fillStyle || 'solid',
    strokeWidth: freedraw.strokeWidth || 1,
    strokeStyle: freedraw.strokeStyle || 'solid',
    roughness: freedraw.roughness ?? 1,
    opacity: freedraw.opacity ?? 100,
    groupIds: freedraw.groupIds || [],
    roundness: null,
    seed: freedraw.seed || Math.floor(Math.random() * 1000000),
    version: freedraw.version || 1,
    versionNonce: freedraw.versionNonce || Math.floor(Math.random() * 1000000),
    isDeleted: freedraw.isDeleted ?? false,
    boundElements: freedraw.boundElements || null,
    link: freedraw.link || null,
    locked: freedraw.locked || false,
    points: freedraw.points || [],
    pressures: freedraw.pressures || [],
    simulatePressure: freedraw.simulatePressure ?? true,
    lastCommittedPoint: freedraw.lastCommittedPoint || null,
  }
}

// Helper: restore what convertToExcalidrawElements strips or changes. It drops
// startBinding/endBinding/boundElements, and pulls both ends of every arrow in
// by half a pixel, which adds up as the tab rebuilds its scene.
const restoreBindings = (
  convertedElements: readonly any[],
  originalElements: Partial<ExcalidrawElement>[]
): any[] => {
  const originalMap = new Map<string, any>();
  for (const el of originalElements) {
    if (el.id) originalMap.set(el.id, el);
  }

  return convertedElements.map((el: any) => {
    const orig = originalMap.get(el.id);
    if (!orig) return el;

    const patched = { ...el };
    // The skeleton converter also round-trips customData through JSON.
    if (riskSourceOf(orig)) patched.customData = orig.customData;

    if (orig.points) patched.points = orig.points;
    if (orig.startBinding && !el.startBinding) {
      patched.startBinding = orig.startBinding;
    }
    if (orig.endBinding && !el.endBinding) {
      patched.endBinding = orig.endBinding;
    }
    if (orig.boundElements && (!el.boundElements || el.boundElements.length === 0)) {
      patched.boundElements = orig.boundElements;
    }
    if (orig.elbowed !== undefined && el.elbowed === undefined) {
      patched.elbowed = orig.elbowed;
    }

    return patched;
  });
};

const isFrame = (element: Partial<ExcalidrawElement>): element is Partial<Extract<ExcalidrawElement, { type: 'frame' | 'magicframe' }>> =>
  element.type === 'frame' || element.type === 'magicframe'

// A successful restore may still silently discard an unsupported or tiny
// element. Never allow that partial scene to become a full-sync baseline.
export const assertScenePreserved = (
  expected: readonly Partial<ExcalidrawElement>[],
  actual: readonly Partial<ExcalidrawElement>[]
): void => {
  const active = actual.filter(el => !el.isDeleted)
  const actualById = new Map(active.map(el => [el.id, el]))
  if (actualById.size !== active.length) throw new Error('Scene restore produced duplicate element IDs')
  // An element may still name a frame the user deleted (withDeletedFrames).
  const frames = new Set(actual.filter(isFrame).map(el => el.id))
  for (const element of expected) {
    if (element.isDeleted) continue
    const restored = actualById.get(element.id)
    if (!restored || restored.type !== element.type) {
      throw new Error(`Scene restore lost element ${element.id} (${element.type})`)
    }
    if ((element.frameId ?? null) !== (restored.frameId ?? null)) {
      throw new Error(`Scene restore changed frame membership for ${element.id}`)
    }
    if (element.frameId && !frames.has(element.frameId)) {
      throw new Error(`Missing frame ${element.frameId} for ${element.id}`)
    }
    if (isFrame(element) && isFrame(restored)) {
      for (const key of ['x', 'y', 'width', 'height', 'name'] as const) {
        if (element[key] !== undefined && element[key] !== restored[key]) {
          throw new Error(`Scene restore changed frame ${element.id}.${key}`)
        }
      }
    }
  }
}

// The fill BODY_HIT_FILL stays in the tab: the server gets transparent.
export const withoutBodyHitFill = <T extends Partial<ExcalidrawElement>>(elements: readonly T[]): T[] =>
  elements.map(el => (el.backgroundColor === BODY_HIT_FILL ? { ...el, backgroundColor: 'transparent' } : el))

// The tab's elements without the deleted ones, but with its deleted frames.
// Deleting a selected frame leaves its selected children for a second Delete,
// still naming the frame. The scene the tab rebuilds for a server message
// keeps them so, because Undo brings the frame back but not a frameId changed
// outside its history.
export const withDeletedFrames = <T extends Partial<ExcalidrawElement>>(scene: readonly T[]): T[] =>
  scene.filter(el => !el.isDeleted || isFrame(el))

// The tab's elements without the deleted ones, each in a frame that is among
// them: what the tab syncs. Excalidraw keeps a deleted frame in its scene, and
// children may still name it (withDeletedFrames). Once the deleted frame is
// left out, they belong to no frame.
export const withoutDeletedFrames = <T extends Partial<ExcalidrawElement>>(scene: readonly T[]): T[] => {
  const active = scene.filter(el => !el.isDeleted)
  const frames = new Set(active.filter(isFrame).map(el => el.id))
  return active.map(el => (el.frameId && !frames.has(el.frameId) ? { ...el, frameId: null } : el))
}

// Excalidraw 0.18.1's bindTextToContainer leaves a label's frameId null. A
// label belongs to its container's drawing, so the server gets it that way.
export const withLabelFrameIds = <T extends Partial<ExcalidrawElement>>(elements: readonly T[]): T[] => {
  const byId = new Map(elements.map(el => [el.id, el]))
  return elements.map(element => {
    if (element.type !== 'text' || !element.containerId) return element
    const frameId = byId.get(element.containerId)?.frameId ?? null
    return (element.frameId ?? null) === frameId ? element : { ...element, frameId }
  })
}

// The server keeps an agent's `label` on a box after the box already has its
// bound text, and convertToExcalidrawElements would add a second text for it.
// An unchanged label is dropped; a changed one replaces the old text.
export const reconcileAgentLabels = (
  elements: readonly Partial<ExcalidrawElement>[]
): Partial<ExcalidrawElement>[] => {
  const replaced = new Set<string>()
  const reconciled = elements.map(element => {
    const label = (element as { label?: Record<string, unknown> }).label
    if (!label) return element
    const texts = elements.filter(el => el.type === 'text' && (el as { containerId?: string | null }).containerId === element.id)
    if (texts.length === 0) return element
    const current = texts[0] as Record<string, unknown>
    const unchanged = Object.entries(label).every(([key, value]) =>
      current[key === 'text' ? 'originalText' : key] === value)
    if (unchanged) {
      const { label: _label, ...rest } = element as Partial<ExcalidrawElement> & { label?: unknown }
      return rest
    }
    texts.forEach(text => replaced.add(text.id!))
    return {
      ...element,
      boundElements: (element.boundElements ?? []).filter(bound => !replaced.has(bound.id)),
    }
  })
  return reconciled.filter(element => !replaced.has(element.id!))
}

export const prepareServerScene = (
  incoming: readonly Partial<ExcalidrawElement>[]
): ExcalidrawElement[] => {
  if (!Array.isArray(incoming)) throw new Error('Expected a scene element array')
  const elements = reconcileAgentLabels(incoming)
  const ids = new Set<string>()
  for (const element of elements) {
    if (!element || typeof element.id !== 'string' || !element.id ||
        typeof element.type !== 'string' || ids.has(element.id)) {
      throw new Error('Scene contains an invalid or duplicate element ID')
    }
    ids.add(element.id)
    if (!Number.isFinite(element.x) || !Number.isFinite(element.y) ||
        (element.width !== undefined && !Number.isFinite(element.width)) ||
        (element.height !== undefined && !Number.isFinite(element.height))) {
      throw new Error(`Scene contains invalid coordinates for ${element.id}`)
    }
  }

  const validated = validateAndFixBindings([...elements])
  // Native frames express membership through the children's frameId. The
  // skeleton converter instead requires frame.children and recalculates bounds.
  const skeletons = validated.filter(el => !isFrame(el) && !isImageElement(el) && !isFreedrawElement(el)).map(atAlignmentPoint)
  const converted = restoreBindings(
    convertToExcalidrawElements(skeletons as any, { regenerateIds: false }),
    skeletons
  )
  const convertedById = new Map(converted.map(el => [el.id, el]))
  const generatedText = new Map<string, ExcalidrawElement[]>()
  for (const element of converted) {
    if (!ids.has(element.id) && element.type === 'text' && element.containerId) {
      const siblings = generatedText.get(element.containerId) || []
      siblings.push(element)
      generatedText.set(element.containerId, siblings)
    }
  }

  // Preserve the original stacking order, including interleaved frames, images
  // and freehand strokes. Newly expanded labels sit beside their container.
  const ordered = validated.flatMap(element => {
    const next = isFrame(element) ? element
      : isImageElement(element) ? normalizeImageElement(element)
      : isFreedrawElement(element) ? normalizeFreedrawElement(element)
      : convertedById.get(element.id)
    if (!next) throw new Error(`Scene conversion lost element ${element.id}`)
    return [next, ...(generatedText.get(element.id!) || [])]
  })
  const restored = restoreElements(
    recenterBoundTextElements(ordered) as ExcalidrawElement[],
    null,
    { repairBindings: true }
  )
  assertScenePreserved(elements, restored)
  return restored
}

type Update = Parameters<typeof newElementWith>[1]

const newLine = ({ id, ...fields }: Decoration, existing: ExcalidrawElement | undefined): ExcalidrawElement => {
  // A line that moves keeps no index: with its old one, the scene would
  // renumber the elements around it, outside the undo history.
  if (existing) return newElementWith(existing, { ...fields, isDeleted: false, index: null } as Update)
  const [line] = convertToExcalidrawElements([{ id, ...fields }] as Parameters<typeof convertToExcalidrawElements>[0], { regenerateIds: false })
  return { ...line, ...fields, index: null } as unknown as ExcalidrawElement
}

// The scene with each part's line fitted to its body (src/core/parts.ts), or
// null when nothing changes. A line the plan names goes right under a
// cylinder body or right over a queue body; the scene repairs its index. A
// cylinder body's fill follows the fill its line shows (tabBodyFill).
const fitParts = (scene: readonly ExcalidrawElement[]): ExcalidrawElement[] | null => {
  const plan = planParts(scene)
  const fills = new Map<string, string>()
  for (const el of scene) {
    if (partOf(el) !== 'cylinder') continue
    const fixed = { ...el, ...plan.bodies.get(el.id) } as ExcalidrawElement
    const fill = tabBodyFill(fixed)
    if (fixed.backgroundColor !== fill) fills.set(el.id, fill)
  }
  if (planIsEmpty(plan) && fills.size === 0) return null
  const byId = new Map(scene.map(el => [el.id, el]))
  const removed = new Set(plan.remove)
  const beside = new Map<string, { line: ExcalidrawElement; below: boolean }>()
  for (const { decoration, bodyId, below } of plan.decorations) {
    beside.set(bodyId, { line: newLine(decoration, byId.get(decoration.id)), below })
  }
  const moved = new Set([...beside.values()].map(({ line }) => line.id))
  return scene.flatMap(el => {
    if (moved.has(el.id)) return []
    const fix = plan.bodies.get(el.id)
    const fill = fills.get(el.id)
    const next = fix || fill ? newElementWith(el, { ...fix, ...(fill ? { backgroundColor: fill } : {}) } as Update)
      : removed.has(el.id) ? newElementWith(el, { isDeleted: true })
      : el
    const added = beside.get(el.id)
    if (!added) return [next]
    return added.below ? [added.line, next] : [next, added.line]
  })
}

export const fitDerived = (scene: readonly ExcalidrawElement[]): ExcalidrawElement[] | null => {
  const parts = fitParts(scene)
  const current = parts ?? scene
  const plan = planAnnotations(current, (text, fontSize, fontFamily) => {
    const [note] = convertToExcalidrawElements([{ type: 'text', text, x: 0, y: 0, fontSize, fontFamily }])
    return { width: note!.width, height: note!.height }
  })
  if (!plan.remove.length && !plan.elements.length) return parts

  const updates = new Map(plan.elements.map(el => [el.id, el]))
  const remove = new Set(plan.remove)
  const fitted = current.map(el => {
    if (remove.has(el.id)) return newElementWith(el, { isDeleted: true })
    const update = updates.get(el.id)
    if (!update) return el
    updates.delete(el.id)
    return newElementWith(el, { ...update, isDeleted: false } as Update)
  })
  if (updates.size) {
    const added = convertToExcalidrawElements([...updates.values()] as Parameters<typeof convertToExcalidrawElements>[0], { regenerateIds: false })
    for (const el of added) fitted.push({ ...el, ...updates.get(el.id), index: null } as ExcalidrawElement)
  }
  return fitted
}
