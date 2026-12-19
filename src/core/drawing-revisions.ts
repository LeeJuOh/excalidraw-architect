import { annotationOf } from './annotations.js';
import type { ServerElement } from '../types.js';
import { legendOf } from './legend.js';
import { partColors } from './parts.js';

// frameId -> revision. Reads return it; writes send back what was last seen.
export type Revisions = Record<string, number>;

interface FrameRevision {
  revision: number;
  // The revision of the last browser sync that changed the drawing; 0 if none did.
  userChangedAt: number;
  content: string;
}

export function frameOf(el: Pick<ServerElement, 'type' | 'frameId'> & { id?: string }): string | null | undefined {
  return el.type === 'frame' ? el.id : el.frameId;
}

// Per drawing the higher number wins, so an older answer never hides a newer one.
export function mergeRevisions(into: Revisions, from: Revisions): void {
  for (const [frameId, revision] of Object.entries(from)) {
    if (revision > (into[frameId] ?? 0)) into[frameId] = revision;
  }
}

// The part of `revisions` that covers the drawings these elements belong to.
export function revisionsFor(elements: Pick<ServerElement, 'id' | 'type' | 'frameId'>[], revisions: Revisions): Revisions {
  const picked: Revisions = {};
  for (const el of elements) {
    const frameId = frameOf(el);
    if (frameId && revisions[frameId] !== undefined) picked[frameId] = revisions[frameId];
  }
  return picked;
}

const FIELD = '\x1f';
const RECORD = '\x1e';
const int = (n: unknown): number | '' => (typeof n === 'number' ? Math.round(n) : '');
const plain = (t: unknown): string => (typeof t !== 'string' ? '' : t.includes('\r') ? t.replace(/\r\n?/g, '\n') : t);
// A label whose box is gone is detached by the tab and leaves the drawing.
const isLabel = (el: ServerElement): boolean => el.type === 'text' && !!el.containerId;
const isDerived = (el: ServerElement): boolean => legendOf(el) !== undefined || annotationOf(el) !== undefined;

// What the user can change in a drawing and the tab never derives by itself.
// On every scene the server sends, the tab turns a label into a bound text
// with a new id, fills default styles, measures text, slides centered text,
// moves arrows by a pixel and may grow a labelled box taller. Members keep
// their order in both forms, so nothing is sorted.
export function projectDrawings(store: ReadonlyMap<string, ServerElement>): Map<string, string> {
  const records = new Map<string, string[]>();
  for (const el of store.values()) if (el.type === 'frame') records.set(el.id, []);
  const labels = labelsOf(store);
  for (const el of store.values()) {
    const drawing = records.get(frameOf(el) as string);
    if (drawing && !el.isDeleted && !isLabel(el) && !isDerived(el)) drawing.push(recordOf(store, el, labels));
  }
  const drawings = new Map<string, string>();
  for (const [frameId, list] of records) drawings.set(frameId, list.join(RECORD));
  return drawings;
}

// Box id -> the text of its bound label.
function labelsOf(store: ReadonlyMap<string, ServerElement>): Map<string, string> {
  const labels = new Map<string, string>();
  for (const el of store.values()) if (isLabel(el)) labels.set(el.containerId!, plain(el.originalText ?? el.text));
  return labels;
}

// One element's part of its drawing's projection.
function recordOf(store: ReadonlyMap<string, ServerElement>, el: ServerElement, labels: ReadonlyMap<string, string>): string {
  const change = el.customData?.archdraw?.change;
  const risk = el.customData?.archdraw?.risk;
  const mark = change || risk ? FIELD + JSON.stringify({ change, risk, riskDetail: el.riskDetail }) : '';
  const label = el.label ? plain(el.label.text) : labels.get(el.id);
  if (el.type === 'frame') {
    return `${el.id}${FIELD}frame${FIELD}${int(el.x)}${FIELD}${int(el.y)}${FIELD}${int(el.width)}${FIELD}${int(el.height)}${FIELD}${el.name ?? ''}`;
  }
  if (el.type === 'text') {
    const text = el as ServerElement & { textAlign?: string; verticalAlign?: string };
    const x = !text.textAlign || text.textAlign === 'left' ? int(el.x) : '';
    const y = !text.verticalAlign || text.verticalAlign === 'top' ? int(el.y) : '';
    return `${el.id}${FIELD}text${FIELD}${plain(el.originalText ?? el.text)}${FIELD}${x}${FIELD}${y}`;
  }
  if (el.type === 'arrow' || el.type === 'line') {
    const line = el as ServerElement & { startBinding?: { elementId: string } | null; endBinding?: { elementId: string } | null };
    // The tab unbinds an end whose element is gone.
    const start = line.start?.id ?? line.startBinding?.elementId;
    const end = line.end?.id ?? line.endBinding?.elementId;
    return `${el.id}${FIELD}${el.type}${FIELD}${start && store.has(start) ? start : ''}${FIELD}${end && store.has(end) ? end : ''}${FIELD}${label ?? ''}${FIELD}${el.strokeColor ?? '#1e1e1e'}${FIELD}${el.strokeStyle ?? 'solid'}${mark}`;
  }
  // A label wraps inside its box, so the tab decides the height.
  const height = label === undefined ? int(el.height) : '';
  // A part's colours are the ones its line draws in.
  const { strokeColor, backgroundColor } = partColors(el);
  return `${el.id}${FIELD}${el.type}${FIELD}${int(el.x)}${FIELD}${int(el.y)}${FIELD}${int(el.width)}${FIELD}${height}${FIELD}${label ?? ''}${FIELD}${strokeColor}${FIELD}${backgroundColor}${FIELD}${el.strokeStyle ?? 'solid'}${mark}${FIELD}${el.angle ?? 0}`;
}

// The elements whose records hold what happened to `ids`: a label is part
// of its box's record. The tab sends a label as its own element with a new
// id, so a label one scene has may be missing from the other.
export function ownersOf(ids: readonly string[], scenes: readonly ReadonlyMap<string, Pick<ServerElement, 'type' | 'containerId'>>[]): string[] {
  const owners = new Set<string>();
  for (const id of ids) {
    const container = scenes.map(scene => scene.get(id)).find(el => el?.type === 'text' && el.containerId)?.containerId;
    owners.add(container ?? id);
  }
  return [...owners];
}

// The given elements as the projection sees them in `store`: each one's
// drawing and record. A label stands for its box. An element in no drawing,
// deleted, absent or in a legend has none.
export type ElementRecords = Map<string, { frameId: string; record: string } | undefined>;

export function recordsOf(store: ReadonlyMap<string, ServerElement>, ids: readonly string[]): ElementRecords {
  const records: ElementRecords = new Map();
  if (ids.length === 0) return records;
  const labels = labelsOf(store);
  for (const id of ids) {
    const found = store.get(id);
    const el = found && isLabel(found) ? store.get(found.containerId!) : found;
    const frameId = el && !el.isDeleted && !isDerived(el) ? frameOf(el) : undefined;
    records.set(id, el && frameId && store.get(frameId)?.type === 'frame' ? { frameId, record: recordOf(store, el, labels) } : undefined);
  }
  return records;
}

// The drawings where one of the elements left, arrived or changed between two records of it.
export function changedDrawings(before: ElementRecords, after: ElementRecords): Set<string> {
  const changed = new Set<string>();
  for (const [id, was] of before) {
    const now = after.get(id);
    if (was?.frameId === now?.frameId && was?.record === now?.record) continue;
    if (was) changed.add(was.frameId);
    if (now) changed.add(now.frameId);
  }
  return changed;
}

// One per canvas server. Element versions cannot tell a user's edit apart:
// a browser sync replaces every element and resets them all.
export class DrawingRevisions {
  private frames = new Map<string, FrameRevision>();
  // Server-wide and only goes up, so a drawing that is deleted and comes back
  // still gets a number above any a client has seen.
  private counter = 0;

  // Drawings the write touched or changed get a new revision. Who changed
  // them last stays as it was.
  afterAgentWrite(store: ReadonlyMap<string, ServerElement>, touched: ReadonlySet<string>): void {
    this.refresh(store, () => false, touched);
  }

  // A drawing that changed, or appeared, through the browser is the user's
  // change when the user changed it (`userFrames`). The rest changed because
  // the tab rewrote what the agent wrote. A client that does not say which
  // drawings the user changed has every changed one counted.
  afterSync(store: ReadonlyMap<string, ServerElement>, userFrames?: ReadonlySet<string>): void {
    this.refresh(store, frameId => !userFrames || userFrames.has(frameId));
  }

  // The first drawing the write touches that the user changed after the
  // caller last read it. A caller that sends no revisions does not take part.
  staleFrame(base: Revisions | undefined, touched: Iterable<string>): string | undefined {
    if (!base) return undefined;
    for (const frameId of touched) {
      const frame = this.frames.get(frameId);
      if (frame && (base[frameId] ?? 0) < frame.userChangedAt) return frameId;
    }
    return undefined;
  }

  revisionsOf(frameIds: Iterable<string>): Revisions {
    const revisions: Revisions = {};
    for (const frameId of frameIds) {
      const frame = this.frames.get(frameId);
      if (frame) revisions[frameId] = frame.revision;
    }
    return revisions;
  }

  all(): Revisions {
    return this.revisionsOf(this.frames.keys());
  }

  private refresh(store: ReadonlyMap<string, ServerElement>, byUser: (frameId: string) => boolean, touched?: ReadonlySet<string>): void {
    const next = new Map<string, FrameRevision>();
    for (const [frameId, content] of projectDrawings(store)) {
      const old = this.frames.get(frameId);
      if (old && old.content === content && !touched?.has(frameId)) {
        next.set(frameId, old);
        continue;
      }
      const revision = ++this.counter;
      next.set(frameId, { revision, userChangedAt: byUser(frameId) ? revision : old?.userChangedAt ?? 0, content });
    }
    this.frames = next;
  }
}
