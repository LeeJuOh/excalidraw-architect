import {
  CHANGE_KINDS,
  LINE_BREAK,
  type Change,
  generateId,
  ServerElement,
  normalizeFontFamily,
  defaultLabelFontSize,
  labelStrokeColorFor,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE
} from '../types.js';
import { operationIndex } from './annotations.js';
import { z } from 'zod';
import { PART_SIZE, type PartKind, withNamedColors } from './parts.js';

// Normalize points to [x, y] tuple format that Excalidraw expects
export function normalizePoints(points: Array<{ x: number; y: number } | [number, number]>): [number, number][] {
  return points.map(p => {
    if (Array.isArray(p)) return p as [number, number];
    return [p.x, p.y] as [number, number];
  });
}

// Helper function to convert text property to label format for Excalidraw
export function convertTextToLabel(element: ServerElement): ServerElement {
  const { text, ...rest } = element;
  if (text) {
    // For standalone text elements, keep text as direct property
    if (element.type === 'text') {
      return element; // Keep text as direct property
    }
    // For other elements (rectangle, ellipse, diamond), convert to label format.
    // Excalidraw builds the label text from `label` alone, not from the container.
    const strokeColor = labelStrokeColorFor(element);
    return {
      ...rest,
      label: {
        text,
        fontFamily: normalizeFontFamily(element.fontFamily) ?? DEFAULT_FONT_FAMILY,
        fontSize: element.fontSize ?? defaultLabelFontSize(element.type),
        ...(strokeColor ? { strokeColor } : {})
      }
    } as ServerElement;
  }
  return element;
}

const kind = z.enum(CHANGE_KINDS);
export const ChangeSchema = z.union([
  kind, z.array(z.object({ name: z.string().trim().min(1), kind }).strict()).min(1)
]).nullable().optional();

const RiskLine = z.string()
  .refine(text => !LINE_BREAK.test(text) && text.trim().length > 0, 'risk must be one nonblank line')
  .transform(text => text.trim());
export const RiskSchema = RiskLine.nullable().optional();
export const RiskDetailSchema = z.string().trim().min(1).nullable().optional();

const badgeTargets = ['rectangle', 'ellipse', 'diamond', 'arrow'];

export function applyRisk(el: ServerElement, risk: string | null | undefined, detail: string | null | undefined): void {
  const data = el.customData?.archdraw;
  if (data?.riskDetail !== undefined) throw new Error(`${el.id}: set riskDetail on the target, outside customData`);
  const value = risk === undefined ? data?.risk : risk;
  if (value && !badgeTargets.includes(el.type)) throw new Error(`${el.id}: set risk on a box or arrow`);
  if (detail && !RiskLine.safeParse(value).success) throw new Error(`${el.id}: riskDetail requires a risk`);
  if (risk !== undefined) {
    const { risk: _old, ...archdraw } = data ?? {};
    el.customData = { ...el.customData, archdraw: risk === null ? archdraw : { ...archdraw, risk } };
  }
  if (detail) el.riskDetail = detail;
  else if (detail === null || !value || value !== data?.risk) delete el.riskDetail;
}

export function withChange(el: ServerElement, change: Change | null, label = ''): ServerElement['customData'] {
  const { change: _old, ...archdraw } = el.customData?.archdraw ?? {};
  if (change === null) return { ...el.customData, archdraw };
  if (el.type === 'arrow' && label.trim()) {
    if (!Array.isArray(change)) throw new Error(`${el.id}: give a change list with the name and kind of each changed operation`);
    const first = label.split(/\r?\n/, 1)[0]!;
    const seen = new Set<number>();
    for (const { name } of change) {
      const at = operationIndex(first, name);
      if (at < 0 || seen.has(at)) {
        throw new Error(`${el.id}: "${name}" must name one whole operation on line 1, without its step number, and occur once in change`);
      }
      seen.add(at);
    }
  } else {
    if (Array.isArray(change) || !badgeTargets.includes(el.type)) {
      throw new Error(`${el.id}: give a single change kind for a box or an unlabelled horizontal arrow`);
    }
  }
  return { ...el.customData, archdraw: { ...archdraw, change } };
}

export interface ElementInput {
  id?: string;
  type: string;
  points?: Array<{ x: number; y: number } | [number, number]>;
  startElementId?: string;
  endElementId?: string;
  fontFamily?: string | number;
  part?: PartKind;
  [key: string]: unknown;
}

// A part is a rectangle that carries its kind; the canvas server draws the rest.
function asPart<T extends { type: string }>(part: PartKind, props: T): T {
  if (props.type !== 'rectangle') {
    throw new Error(`part "${part}" is drawn on a rectangle; set type "rectangle"`);
  }
  const body = {
    width: PART_SIZE[part].width,
    height: PART_SIZE[part].height,
    ...props,
    customData: { archdraw: { part } }
  };
  return withNamedColors(body, body as { strokeColor?: unknown; backgroundColor?: unknown });
}

// Shared element preparation: id generation, arrow binding conversion,
// fontFamily normalization, default points for bound arrows, timestamps,
// and text→label conversion. Used by create/batch-create in both the MCP
// server and the CLI so the two front-ends produce identical elements.
export function prepareElement(elementData: ElementInput): ServerElement {
  const { startElementId, endElementId, id: customId, part, ...input } = elementData;
  const elementProps = part ? asPart(part, input) : input;
  const id = customId || generateId();
  const element: ServerElement = {
    id,
    ...elementProps,
    points: elementProps.points ? normalizePoints(elementProps.points) : undefined,
    // Convert binding IDs to Excalidraw's start/end format
    ...(startElementId ? { start: { id: startElementId } } : {}),
    ...(endElementId ? { end: { id: endElementId } } : {}),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1
  } as ServerElement;

  // Normalize fontFamily from string names to numeric values
  if (element.fontFamily !== undefined) {
    element.fontFamily = normalizeFontFamily(element.fontFamily);
  }

  if (element.type === 'text') {
    element.fontFamily ??= DEFAULT_FONT_FAMILY;
    element.fontSize ??= DEFAULT_FONT_SIZE;
  }

  // For bound arrows without explicit points, set a default
  if ((startElementId || endElementId) && !elementProps.points) {
    (element as any).points = [[0, 0], [100, 0]];
  }

  // Convert text to label format for Excalidraw
  return convertTextToLabel(element);
}

// Shared update-payload preparation (points, fontFamily, text→label,
// updatedAt) — used by the MCP update_element tool and the CLI.
//
// `knownType` is the element's actual type as fetched from the canvas.
// Update payloads usually don't carry `type`, and text→label conversion must
// only happen for non-text elements — converting a standalone text element's
// `text` into `label` silently fails to change the visible text.
export function prepareElementUpdate(
  id: string,
  updates: Record<string, unknown>,
  knownType?: string
): Partial<ServerElement> & { id: string } {
  if (updates.part !== undefined) {
    throw new Error('part is set when the element is created; delete the element and create it again to change it');
  }
  const { points: rawPoints, ...rest } = updates as {
    points?: Array<{ x: number; y: number } | [number, number]>;
    [key: string]: unknown;
  };

  // The element named by `id` is the one updated, whatever id the updates hold.
  const updatePayload: Partial<ServerElement> & { id: string } = {
    ...rest,
    id,
    points: rawPoints ? normalizePoints(rawPoints) : undefined,
    updatedAt: new Date().toISOString()
  };

  if (updatePayload.fontFamily !== undefined) {
    updatePayload.fontFamily = normalizeFontFamily(updatePayload.fontFamily);
  }

  // Convert text→label only when the element is known to be a non-text
  // shape. Unknown type keeps `text` as-is (the safe direction for text
  // elements; when the canvas is up, callers always know the type).
  // A shape draws no text itself, so its font belongs to its label. The label
  // here may lack `text`; the server merges it into the stored label.
  const effectiveType = (updates.type as string | undefined) ?? knownType;
  const { text, fontFamily, fontSize } = updatePayload;
  if (effectiveType && effectiveType !== 'text' &&
      (text !== undefined || fontFamily !== undefined || fontSize !== undefined)) {
    const { text: _text, ...withoutText } = updatePayload;
    const label = {
      ...(text !== undefined ? { text } : {}),
      ...(fontFamily !== undefined ? { fontFamily } : {}),
      ...(fontSize !== undefined ? { fontSize } : {})
    };
    return { ...withoutText, label } as Partial<ServerElement> & { id: string };
  }

  return updatePayload;
}
