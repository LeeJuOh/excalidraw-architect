import { annotationOf } from './annotations.js';
import logger from '../utils/logger.js';
import { generateId, normalizeFontFamily, ServerElement } from '../types.js';
import {
  getElementFromCanvas,
  applyChangesOnCanvas,
  batchCreateElementsOnCanvas,
  getElements
} from './canvas-client.js';
import type { EvidenceProblem } from './evidence.js';

export type Alignment = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';
export type Direction = 'horizontal' | 'vertical';

type ElementUpdate = Partial<ServerElement> & { id: string };

// Sends the updates as one write, so a drawing the user changed refuses all
// of them. Returns how many were written: all of them or none.
async function writeUpdates(updates: ElementUpdate[]): Promise<number> {
  if (updates.length === 0) return 0;
  const written = await applyChangesOnCanvas({ update: updates });
  return written?.updated.length ?? 0;
}

// The elements that are on the canvas, in the order of the ids.
async function existingElements(elementIds: string[]): Promise<ServerElement[]> {
  const found = await Promise.all(elementIds.map(id => getElementFromCanvas(id)));
  return found.filter((el): el is ServerElement => el !== null);
}

export async function alignElements(
  elementIds: string[],
  alignment: Alignment
): Promise<{ aligned: boolean; elementIds: string[]; alignment: Alignment; successCount: number }> {
  // Fetch all elements
  const elementsToAlign: ServerElement[] = [];
  for (const id of elementIds) {
    const el = await getElementFromCanvas(id);
    if (el) elementsToAlign.push(el);
  }

  if (elementsToAlign.length < 2) {
    throw new Error('Need at least 2 elements to align');
  }

  // Calculate alignment target
  let updateFn: (el: ServerElement) => { x?: number; y?: number };
  switch (alignment) {
    case 'left': {
      const minX = Math.min(...elementsToAlign.map(el => el.x));
      updateFn = () => ({ x: minX });
      break;
    }
    case 'right': {
      const maxRight = Math.max(...elementsToAlign.map(el => el.x + (el.width || 0)));
      updateFn = (el) => ({ x: maxRight - (el.width || 0) });
      break;
    }
    case 'center': {
      const centers = elementsToAlign.map(el => el.x + (el.width || 0) / 2);
      const avgCenter = centers.reduce((a, b) => a + b, 0) / centers.length;
      updateFn = (el) => ({ x: avgCenter - (el.width || 0) / 2 });
      break;
    }
    case 'top': {
      const minY = Math.min(...elementsToAlign.map(el => el.y));
      updateFn = () => ({ y: minY });
      break;
    }
    case 'bottom': {
      const maxBottom = Math.max(...elementsToAlign.map(el => el.y + (el.height || 0)));
      updateFn = (el) => ({ y: maxBottom - (el.height || 0) });
      break;
    }
    case 'middle': {
      const middles = elementsToAlign.map(el => el.y + (el.height || 0) / 2);
      const avgMiddle = middles.reduce((a, b) => a + b, 0) / middles.length;
      updateFn = (el) => ({ y: avgMiddle - (el.height || 0) / 2 });
      break;
    }
  }

  const successCount = await writeUpdates(elementsToAlign.map(el => ({ id: el.id, ...updateFn(el) })));

  if (successCount === 0) {
    throw new Error('Failed to align any elements: HTTP server unavailable');
  }

  return { aligned: true, elementIds, alignment, successCount };
}

export async function distributeElements(
  elementIds: string[],
  direction: Direction
): Promise<{ distributed: boolean; elementIds: string[]; direction: Direction; count: number }> {
  // Fetch all elements
  const elementsToDist: ServerElement[] = [];
  for (const id of elementIds) {
    const el = await getElementFromCanvas(id);
    if (el) elementsToDist.push(el);
  }

  if (elementsToDist.length < 3) {
    throw new Error('Need at least 3 elements to distribute');
  }

  const updates: ElementUpdate[] = [];
  if (direction === 'horizontal') {
    // Sort by x position
    elementsToDist.sort((a, b) => a.x - b.x);
    const first = elementsToDist[0]!;
    const last = elementsToDist[elementsToDist.length - 1]!;
    const totalSpan = (last.x + (last.width || 0)) - first.x;
    const totalElementWidth = elementsToDist.reduce((sum, el) => sum + (el.width || 0), 0);
    const gap = (totalSpan - totalElementWidth) / (elementsToDist.length - 1);

    let currentX = first.x;
    for (const el of elementsToDist) {
      updates.push({ id: el.id, x: currentX });
      currentX += (el.width || 0) + gap;
    }
  } else {
    // Sort by y position
    elementsToDist.sort((a, b) => a.y - b.y);
    const first = elementsToDist[0]!;
    const last = elementsToDist[elementsToDist.length - 1]!;
    const totalSpan = (last.y + (last.height || 0)) - first.y;
    const totalElementHeight = elementsToDist.reduce((sum, el) => sum + (el.height || 0), 0);
    const gap = (totalSpan - totalElementHeight) / (elementsToDist.length - 1);

    let currentY = first.y;
    for (const el of elementsToDist) {
      updates.push({ id: el.id, y: currentY });
      currentY += (el.height || 0) + gap;
    }
  }
  if (await writeUpdates(updates) === 0) {
    throw new Error('Failed to distribute any elements: HTTP server unavailable');
  }

  return { distributed: true, elementIds, direction, count: elementsToDist.length };
}

export async function setElementsLocked(
  elementIds: string[],
  locked: boolean
): Promise<{ elementIds: string[]; successCount: number }> {
  // An element that is not on the canvas is skipped and not counted.
  const successCount = await writeUpdates((await existingElements(elementIds)).map(el => ({ id: el.id, locked })));

  if (successCount === 0) {
    throw new Error(`Failed to ${locked ? 'lock' : 'unlock'} any elements: HTTP server unavailable`);
  }

  return { elementIds, successCount };
}

// Group elements by appending a fresh groupId to each element's groupIds on
// the canvas. Canvas element state (not process-local memory) is the source
// of truth so per-invocation clients like the CLI behave identically.
export async function groupElements(
  elementIds: string[]
): Promise<{ groupId: string; elementIds: string[]; successCount: number }> {
  const groupId = generateId();

  // Append the new groupId to existing groups to preserve multi-group membership
  const members = await existingElements(elementIds);
  const successCount = await writeUpdates(members.map(el => ({ id: el.id, groupIds: [...(el.groupIds || []), groupId] })));

  if (successCount === 0) {
    throw new Error('Failed to group any elements: HTTP server unavailable');
  }

  return { groupId, elementIds, successCount };
}

// Ungroup by finding members via canvas groupIds. Optionally seeded with a
// known member list (the MCP server's legacy in-memory group map) for
// backward compatibility.
export async function ungroupElements(
  groupId: string,
  knownMemberIds?: string[]
): Promise<{ groupId: string; ungrouped: boolean; elementIds: string[]; successCount: number }> {
  let memberIds = knownMemberIds;
  if (!memberIds || memberIds.length === 0) {
    const allElements = await getElements();
    memberIds = allElements
      .filter(el => (el.groupIds || []).includes(groupId))
      .map(el => el.id);
  }

  if (memberIds.length === 0) {
    throw new Error(`Group ${groupId} not found`);
  }

  // Remove only this specific groupId, preserve others
  const found = await Promise.all(memberIds.map(id => getElementFromCanvas(id)));
  const updates: ElementUpdate[] = [];
  found.forEach((element, i) => {
    if (!element) {
      logger.warn(`Element ${memberIds[i]} not found on canvas, skipping ungroup`);
      return;
    }
    updates.push({ id: element.id, groupIds: (element.groupIds || []).filter(gid => gid !== groupId) });
  });
  const successCount = await writeUpdates(updates);

  if (successCount === 0) {
    throw new Error('Failed to ungroup: no elements were updated (elements may not exist on canvas)');
  }

  return { groupId, ungrouped: true, elementIds: memberIds, successCount };
}

export async function duplicateElements(
  elementIds: string[],
  offsetX = 20,
  offsetY = 20
): Promise<{
  duplicates: ServerElement[];
  canvasElements: ServerElement[];
  staleEvidence: EvidenceProblem[];
  offsetX: number;
  offsetY: number;
}> {
  const duplicates: ServerElement[] = [];
  const originals = new Map((await existingElements(elementIds)).map(el => [el.id, el]));
  const annotated = (el?: ServerElement) => el?.customData?.archdraw?.change || el?.customData?.archdraw?.risk;
  for (const id of elementIds) {
    const original = originals.get(id);
    if (!original) {
      logger.warn(`Element ${id} not found, skipping duplicate`);
      continue;
    }

    if (annotationOf(original) !== undefined) continue;
    if (original.containerId && annotated(originals.get(original.containerId))) continue;
    const { createdAt, updatedAt, version, syncedAt, source, syncTimestamp, ...rest } = original;
    if (annotated(original) && !original.label) {
      const ref = original.boundElements?.find(binding => binding.type === 'text');
      const label = ref && (originals.get(ref.id) ?? await getElementFromCanvas(ref.id));
      if (label?.containerId === original.id) {
        rest.label = {
          text: label.originalText ?? label.text ?? '',
          fontFamily: normalizeFontFamily(label.fontFamily), fontSize: label.fontSize, strokeColor: label.strokeColor
        };
        rest.boundElements = original.boundElements?.filter(binding => binding.type !== 'text');
      }
    }
    const duplicate: ServerElement = {
      ...rest,
      id: generateId(),
      x: original.x + offsetX,
      y: original.y + offsetY,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      version: 1
    };
    duplicates.push(duplicate);
  }

  if (duplicates.length === 0) {
    throw new Error('No elements could be duplicated (none found)');
  }

  const created = await batchCreateElementsOnCanvas(duplicates, { copy: true });
  if (!created) {
    throw new Error('Failed to duplicate elements: HTTP server unavailable');
  }
  return { duplicates, canvasElements: created.elements, staleEvidence: created.staleEvidence, offsetX, offsetY };
}
