import express, { Request, Response, NextFunction } from 'express';
import { WebSocketServer } from 'ws';
import { createServer, IncomingMessage } from 'http';
import net from 'net';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import logger from './utils/logger.js';
import {
  elements,
  files,
  generateId,
  EXCALIDRAW_ELEMENT_TYPES,
  ServerElement,
  ExcalidrawElementType,
  ExcalidrawFile,
  WebSocketMessage,
  ElementCreatedMessage,
  ElementUpdatedMessage,
  ElementDeletedMessage,
  BatchCreatedMessage,
  SyncStatusMessage,
  InitialElementsMessage,
  normalizeFontFamily,
  defaultLabelFontSize,
  labelStrokeColorFor,
  INK,
  DEFAULT_FONT_FAMILY
} from './types.js';
import { z } from 'zod';
import WebSocket from 'ws';
import { isMainModule } from './core/entry.js';
import {
  saveSnapshot,
  listSnapshots,
  readSnapshot,
  SnapshotExistsError,
  SnapshotNameError
} from './core/snapshot-store.js';
import {
  CANVAS_SERVICE_NAME,
  claimSessionRecord,
  removeSessionRecord,
  SessionRecord,
  CanvasReadyMessage
} from './core/sessions.js';
import {
  assertFrameMembership,
  assertFramesHaveContent,
  clampFrameSize,
  findFrame,
  fitFrame,
  frameMembers,
  moveFrameMembers
} from './core/frames.js';
import { recordSave, recordSnapshot, saveStateReport } from './core/save-state.js';
import { assertEvidence, findEvidenceProblems } from './core/evidence.js';
import { annotationOf, isAnnotationId, isHorizontal, planAnnotations } from './core/annotations.js';
import { ChangeSchema, RiskSchema, RiskDetailSchema, withChange, applyRisk } from './core/normalize.js';
import { badgeProblems, layoutProblemsFor, type LayoutProblem } from './core/layout-check.js';
import { DrawingRevisions, Revisions, changedDrawings, frameOf, ownersOf, recordsOf } from './core/drawing-revisions.js';
import { BODY_HIT_FILL, partOf, planIsEmpty, planParts, withNamedColors } from './core/parts.js';
import { isLegendId, legendOf, legendPlanIsEmpty, parseColorMeanings, planLegends } from './core/legend.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({
  server,
  verifyClient: (info, accept) => accept(isOwnRequest(info.req), 403)
});

function ownHosts(): string[] {
  return ['localhost', '127.0.0.1', '[::1]', formatHostForUrl(HOST).toLowerCase()];
}

function isOwnRequest(req: IncomingMessage): boolean {
  const hostPart = req.headers.host?.toLowerCase().match(/^(\[[^\]]*\]|[^:]*)(?::\d+)?$/)?.[1];
  if (!hostPart || !ownHosts().includes(hostPart)) return false;
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  const port = (server.address() as net.AddressInfo).port;
  return ownHosts().some(host => origin === `http://${host}:${port}`);
}

// Middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  if (isOwnRequest(req)) return next();
  res.status(403).json({ success: false, error: 'Forbidden: the canvas server accepts only its own page' });
});
app.use(express.json({ limit: '10mb' }));

// Serve static files from the build directory. `index: false` leaves `/` to the
// route below, which puts the session key into the page title.
const staticDir = path.join(__dirname, '../dist');
app.use(express.static(staticDir, { index: false }));
// Also serve frontend assets
app.use(express.static(path.join(__dirname, '../dist/frontend'), { index: false }));
// Serve Excalidraw fonts so the font subsetting worker can fetch them for export
app.use('/assets/fonts', express.static(
  path.join(__dirname, '../node_modules/@excalidraw/excalidraw/dist/prod/fonts')
));

// Browser tabs. Broadcasts, screenshots and the "tab open" check use these.
const clients = new Set<WebSocket>();
// A tab can undo a deletion after its sync removed the target from elements.
// Keep only the removed risk, outside the drawing, until undo or ID reuse.
const deletedRisks = new Map<string, { summary: string; detail: string }>();
// MCP processes attached to this canvas session. They only keep the canvas
// alive: the socket closes when the process dies, even on kill -9.
const agentSockets = new Set<WebSocket>();

// Broadcast to all connected clients
function broadcast(message: WebSocketMessage): number {
  const data = JSON.stringify(message);
  let sent = 0;
  clients.forEach(client => {
    try {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data);
        sent++;
      }
    } catch (err) {
      logger.warn('Failed to send to client, removing');
      clients.delete(client);
    }
  });
  return sent;
}

function normalizeLineBreakMarkup(text: string): string {
  return text
    .replace(/<\s*b\s*r\s*\/?\s*>/gi, '\n')
    .replace(/\n{3,}/g, '\n\n');
}

// WebSocket connection handling
wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
  const role = new URL(req.url ?? '/', 'http://localhost').searchParams.get('role');
  if (role === 'agent') {
    agentSockets.add(ws);
    logger.info('Agent attached');
    const detach = (): void => {
      agentSockets.delete(ws);
      logger.info('Agent detached');
      updateIdleTimer();
    };
    ws.on('close', detach);
    ws.on('error', detach);
    updateIdleTimer();
    return;
  }

  clients.add(ws);
  logger.info('New WebSocket connection established');
  updateIdleTimer();

  // Send current elements to new client
  const filesObj: Record<string, ExcalidrawFile> = {};
  files.forEach((f, id) => { filesObj[id] = f; });
  const initialMessage: InitialElementsMessage & { files?: Record<string, ExcalidrawFile> } = {
    type: 'initial_elements',
    elements: Array.from(elements.values()),
    ...(files.size > 0 ? { files: filesObj } : {})
  };
  ws.send(JSON.stringify(initialMessage));

  // Send sync status to new client
  const syncMessage: SyncStatusMessage = {
    type: 'sync_status',
    elementCount: elements.size,
    timestamp: new Date().toISOString()
  };
  ws.send(JSON.stringify(syncMessage));

  ws.on('close', () => {
    clients.delete(ws);
    if (!clients.size) deletedRisks.clear();
    logger.info('WebSocket connection closed');
    updateIdleTimer();
  });

  ws.on('error', (error) => {
    logger.error('WebSocket error:', error);
    clients.delete(ws);
    updateIdleTimer();
  });
});

// Schema validation
const LabelSchema = z.object({
  text: z.string(),
  fontFamily: z.union([z.string(), z.number()]).optional(),
  fontSize: z.number().optional(),
  strokeColor: z.string().optional()
});

const CopiedElementSchema = z.object({
  id: z.string().optional(), // Allow passing ID for MCP sync
  type: z.enum(Object.values(EXCALIDRAW_ELEMENT_TYPES) as [ExcalidrawElementType, ...ExcalidrawElementType[]]),
  x: z.number(),
  y: z.number(),
  width: z.number().optional(),
  height: z.number().optional(),
  backgroundColor: z.string().optional(),
  strokeColor: z.string().optional(),
  strokeWidth: z.number().optional(),
  strokeStyle: z.string().optional(),
  roughness: z.number().optional(),
  opacity: z.number().optional(),
  text: z.string().optional(),
  label: LabelSchema.optional(),
  fontSize: z.number().optional(),
  fontFamily: z.union([z.string(), z.number()]).optional(),
  // Bound-text back-pointer — without it, zod strips containerId on import
  // and re-imported bound labels detach from their containers
  containerId: z.string().nullable().optional(),
  // Excalidraw identity fields — preserve through import so re-exported
  // scenes keep their stacking order, roughness seeds, and timestamps, and
  // no-op import→export cycles stay byte-stable
  index: z.string().nullable().optional(),
  seed: z.number().optional(),
  versionNonce: z.number().optional(),
  updated: z.number().optional(),
  groupIds: z.array(z.string()).optional(),
  frameId: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  change: ChangeSchema,
  risk: RiskSchema,
  riskDetail: RiskDetailSchema,
  // A frame's: what each fill means in the drawing (parseColorMeanings).
  colors: z.unknown().optional(),
  locked: z.boolean().optional(),
  roundness: z.object({ type: z.number(), value: z.number().optional() }).nullable().optional(),
  fillStyle: z.string().optional(),
  // Arrow-specific properties
  points: z.any().optional(),
  start: z.object({ id: z.string() }).optional(),
  end: z.object({ id: z.string() }).optional(),
  startArrowhead: z.string().nullable().optional(),
  endArrowhead: z.string().nullable().optional(),
  elbowed: z.boolean().optional(),
  // Arrow binding properties (preserved for Excalidraw frontend)
  startBinding: z.object({
    elementId: z.string(),
    focus: z.number().optional(),
    gap: z.number().optional(),
    fixedPoint: z.tuple([z.number(), z.number()]).nullable().optional(),
    mode: z.string().optional(),
  }).nullable().optional(),
  endBinding: z.object({
    elementId: z.string(),
    focus: z.number().optional(),
    gap: z.number().optional(),
    fixedPoint: z.tuple([z.number(), z.number()]).nullable().optional(),
    mode: z.string().optional(),
  }).nullable().optional(),
  boundElements: z.array(z.object({
    id: z.string(),
    type: z.enum(['arrow', 'text']),
  })).nullable().optional(),
  // Image-specific properties
  fileId: z.string().optional(),
  status: z.string().optional(),
  scale: z.tuple([z.number(), z.number()]).optional(),
}).passthrough();

function noStoredAnnotations(input: Record<string, unknown>, ctx: z.RefinementCtx): void {
  const data = (input.customData as ServerElement['customData'])?.archdraw;
  for (const field of ['change', 'risk']) {
    if (data?.[field] !== undefined) {
      ctx.addIssue({ code: 'custom', message: `Set ${field} on the target instead of customData.archdraw.${field}` });
    }
  }
}
const CreateElementSchema = CopiedElementSchema.superRefine(noStoredAnnotations);

const UpdateElementSchema = z.object({
  id: z.string(),
  type: z.enum(Object.values(EXCALIDRAW_ELEMENT_TYPES) as [ExcalidrawElementType, ...ExcalidrawElementType[]]).optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  backgroundColor: z.string().optional(),
  strokeColor: z.string().optional(),
  strokeWidth: z.number().optional(),
  strokeStyle: z.string().optional(),
  roughness: z.number().optional(),
  opacity: z.number().optional(),
  text: z.string().optional(),
  originalText: z.string().optional(),
  // `text` may be missing: a font-only change merges into the stored label
  label: LabelSchema.partial().optional(),
  fontSize: z.number().optional(),
  fontFamily: z.union([z.string(), z.number()]).optional(),
  // Bound-text back-pointer — without it, zod strips containerId on import
  // and re-imported bound labels detach from their containers
  containerId: z.string().nullable().optional(),
  // Excalidraw identity fields — preserve through import so re-exported
  // scenes keep their stacking order, roughness seeds, and timestamps, and
  // no-op import→export cycles stay byte-stable
  index: z.string().nullable().optional(),
  seed: z.number().optional(),
  versionNonce: z.number().optional(),
  updated: z.number().optional(),
  groupIds: z.array(z.string()).optional(),
  frameId: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  change: ChangeSchema,
  risk: RiskSchema,
  riskDetail: RiskDetailSchema,
  colors: z.unknown().optional(),
  locked: z.boolean().optional(),
  roundness: z.object({ type: z.number(), value: z.number().optional() }).nullable().optional(),
  fillStyle: z.string().optional(),
  points: z.array(z.union([
    z.tuple([z.number(), z.number()]),
    z.object({ x: z.number(), y: z.number() })
  ])).optional(),
  start: z.object({ id: z.string() }).optional(),
  end: z.object({ id: z.string() }).optional(),
  startArrowhead: z.string().nullable().optional(),
  endArrowhead: z.string().nullable().optional(),
  elbowed: z.boolean().optional(),
  // Arrow binding properties (preserved for Excalidraw frontend)
  startBinding: z.object({
    elementId: z.string(),
    focus: z.number().optional(),
    gap: z.number().optional(),
    fixedPoint: z.tuple([z.number(), z.number()]).nullable().optional(),
    mode: z.string().optional(),
  }).nullable().optional(),
  endBinding: z.object({
    elementId: z.string(),
    focus: z.number().optional(),
    gap: z.number().optional(),
    fixedPoint: z.tuple([z.number(), z.number()]).nullable().optional(),
    mode: z.string().optional(),
  }).nullable().optional(),
  boundElements: z.array(z.object({
    id: z.string(),
    type: z.enum(['arrow', 'text']),
  })).nullable().optional(),
  // Image-specific properties
  fileId: z.string().optional(),
  status: z.string().optional(),
  scale: z.tuple([z.number(), z.number()]).optional(),
}).passthrough().superRefine(noStoredAnnotations);

const drawingRevisions = new DrawingRevisions();
const BaseRevisionsSchema = z.record(z.number()).optional();

// Takes the revisions a write was based on out of its body before the element
// schemas see it: they pass unknown keys through, and PUT would store them.
function takeBaseRevisions(req: Request): Revisions | undefined {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return undefined;
  const { baseRevisions, ...body } = req.body;
  req.body = body;
  return BaseRevisionsSchema.parse(baseRevisions);
}

// The drawings a write touches: the frame of each element before and after
// it. A label belongs to its box's drawing too, with or without a frameId.
function framesOf(els: (ServerElement | undefined)[]): Set<string> {
  const frames = new Set<string>();
  for (const el of els) {
    if (!el) continue;
    for (const frameId of [frameOf(el), el.containerId ? elements.get(el.containerId)?.frameId : undefined]) {
      if (frameId) frames.add(frameId);
    }
  }
  return frames;
}

// A write to a drawing the user changed in the browser after the caller last
// read it would undo or ignore that change. Answers 409; nothing is stored.
function refuseStaleWrite(res: Response, base: Revisions | undefined, touched: Set<string>): boolean {
  const frameId = drawingRevisions.staleFrame(base, touched);
  if (!frameId) return false;
  const name = elements.get(frameId)?.name;
  res.status(409).json({
    success: false,
    error: 'stale_drawing',
    frameId,
    message: `The user changed the drawing ${name ? `"${name}" ` : ''}(frame ${frameId}) in the browser after you last read it, ` +
      'so nothing was written. Read it again with describe_scene (CLI: describe), ' +
      'then redo your change on top of the user\'s change.'
  });
  return true;
}

function referencedElementIds(el: { [key: string]: any }): string[] {
  return [el.frameId, el.containerId, el.startElementId, el.endElementId, el.start?.id, el.end?.id,
    el.startBinding?.elementId, el.endBinding?.elementId, ...(el.boundElements ?? []).map(({ id }: { id: string }) => id)]
    .filter((id): id is string => typeof id === 'string');
}

interface ElementWrite {
  created?: ServerElement[];
  updates?: ElementUpdate[];
  deleteIds?: string[];
}

// The server draws each drawing's legend from its marks (core/legend.ts) and
// draws it again over any change. A write aimed at a legend element would be
// undone, or would put a mark in the legend that the drawing does not have.
// Every write route refuses it here, before anything is stored. Answers 400.
function refuseDerivedWrite(res: Response, write: ElementWrite): boolean {
  const targets = [...(write.created ?? []), ...(write.updates ?? []).map(u => u.updates)];
  const marked = targets.find(el => annotationOf(el as Pick<ServerElement, 'customData'>) !== undefined);
  if (marked) {
    res.status(400).json({ success: false, error: `${marked.id} cannot be marked as a change badge or risk annotation. Set change or risk on the target instead.` });
    return true;
  }
  const createdIds = new Set(write.created?.map(el => el.id));
  const ids = [...(write.deleteIds ?? []), ...(write.updates ?? []).map(u => u.id),
    ...createdIds, ...targets.flatMap(referencedElementIds)];
  for (const id of ids) {
    const el = elements.get(id);
    const owner = el && annotationOf(el);
    if (owner !== undefined) {
      res.status(400).json({ success: false, error: `${id} belongs to a change badge or risk annotation. Update change or risk on ${owner} instead.` });
      return true;
    }
    if (!el && !createdIds.has(id) && isAnnotationId(id)) {
      res.status(400).json({ success: false, error: `${id} is a change badge or risk annotation id. Refer to its target instead.` });
      return true;
    }
  }
  const problem = legendWriteProblem(write);
  if (!problem) return false;
  res.status(400).json({
    success: false,
    error: `${problem}, so nothing was written. The canvas draws each drawing's legend from the marks the drawing uses: ` +
      'change the marks in the drawing instead (a badge, a dashed arrow\'s async, the frame\'s colors).'
  });
  return true;
}

function legendWriteProblem({ created = [], updates = [], deleteIds = [] }: ElementWrite): string | undefined {
  const isLegend = (id: string): boolean => {
    const el = elements.get(id);
    return el !== undefined && legendOf(el) !== undefined;
  };
  const named = (el: object): string | undefined => referencedElementIds(el).find(isLegend);
  for (const id of deleteIds) if (isLegend(id)) return `${id} is part of a legend`;
  for (const { id, body } of updates) {
    if (isLegend(id)) return `${id} is part of a legend`;
    if (legendOf(body as Pick<ServerElement, 'customData'>) !== undefined) return `${id} would get a legend mark`;
    const target = named(body);
    if (target) return `${id} would be bound to ${target}, which is part of a legend`;
  }
  for (const el of created) {
    if (isLegend(el.id) || isLegendId(el.id)) return `${el.id} is the id of a legend element`;
    if (legendOf(el) !== undefined) return `${el.id} copies a legend element`;
    const target = named(el);
    if (target) return `${el.id} would be bound to ${target}, which is part of a legend`;
  }
  return undefined;
}

// Restore and import put back whole drawings, legends included: a copy that
// brings a frame. The server draws each drawing's legend again, so every
// legend element in it is left out, also one that lost its frame or its
// legend mark (it keeps a legend id). A frame is never a legend element. One
// copied in a copy without a frame, as a duplicate, is kept for
// refuseDerivedWrite to refuse.
function withoutCopiedLegends(created: ServerElement[]): ServerElement[] {
  if (!created.some(el => el.type === 'frame')) return created;
  return created.filter(el => el.type === 'frame' || (legendOf(el) === undefined && !isLegendId(el.id)));
}

// Call after the write changed the store. Returns the revisions of the
// drawings it touched, which the caller has now seen.
function revisionsAfterWrite(touched: Set<string>): Revisions {
  drawingRevisions.afterAgentWrite(elements, touched);
  return drawingRevisions.revisionsOf(touched);
}

// API Routes

// Get all elements
app.get('/api/elements', (req: Request, res: Response) => {
  try {
    const elementsArray = Array.from(elements.values());
    res.json({
      success: true,
      elements: elementsArray,
      count: elementsArray.length,
      revisions: drawingRevisions.all()
    });
  } catch (error) {
    logger.error('Error fetching elements:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Create new element
app.post('/api/elements', (req: Request, res: Response) => {
  try {
    const base = takeBaseRevisions(req);
    const params = CreateElementSchema.parse(req.body);
    logger.info('Creating element via API', { type: params.type });

    const element = buildCreatedElement(params);
    if (refuseDerivedWrite(res, { created: [element] })) return;
    const touched = framesOfCreated([element]);
    if (refuseStaleWrite(res, base, touched)) return;
    const { grownFrames, derived } = storeCreatedElements([element]);
    const revisions = revisionsAfterWrite(touched);
    broadcastWrite([element.id], derived);
    broadcastUpdated(grownFrames.filter(frame => !derived.changed.includes(frame)));

    res.json({
      success: true,
      element: elements.get(element.id),
      layoutProblems: layoutProblemsFor([element.id, ...movedAnnotationIds(derived)], elements),
      revisions
    });
  } catch (error) {
    logger.error('Error creating element:', error);
    res.status(400).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// An update as sent: `body` names the fields it touches.
interface ElementUpdate {
  id: string;
  body: Record<string, unknown>;
  updates: z.infer<typeof UpdateElementSchema>;
}

// The drawings an update touches: the element's frame and the frame it moves to.
function framesOfUpdate(existing: ServerElement | undefined, { updates }: ElementUpdate): Set<string> {
  const touched = framesOf([existing]);
  if (typeof updates.frameId === 'string') touched.add(updates.frameId);
  if (typeof updates.containerId === 'string') for (const frameId of framesOf([elements.get(updates.containerId)])) touched.add(frameId);
  return touched;
}

// Update element
app.put('/api/elements/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const base = takeBaseRevisions(req);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    // The path names the element; an id in the body does not move it.
    const updates = UpdateElementSchema.parse({ ...body, id });

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Element ID is required'
      });
    }

    const update: ElementUpdate = { id, body, updates };
    const existingElement = elements.get(id);
    if (!existingElement) {
      return res.status(404).json({
        success: false,
        error: `Element with ID ${id} not found`
      });
    }
    if (refuseDerivedWrite(res, { updates: [update] })) return;
    const touched = framesOfUpdate(existingElement, update);
    if (refuseStaleWrite(res, base, touched)) return;

    const { element, movedIds } = writeUpdate(existingElement, update);
    const revisions = revisionsAfterWrite(touched);

    res.json({
      success: true,
      element,
      layoutProblems: layoutProblemsFor([id, ...movedIds], elements),
      revisions
    });
  } catch (error) {
    logger.error('Error updating element:', error);
    res.status(400).json({
      success: false,
      error: (error as Error).message
    });
  }
});

function syncOriginalText(existingElement: ServerElement, updatedElement: ServerElement, updates: ElementUpdate['updates']): void {
  if (updatedElement.type !== 'text' || updates.text === undefined || updates.originalText !== undefined) return;
  const incomingText = updates.text;
  const existingText = typeof existingElement.text === 'string' ? existingElement.text : '';
  const existingOriginalText = typeof existingElement.originalText === 'string'
    ? existingElement.originalText
    : '';
  const existingOriginalHasBr = /<\s*b\s*r\s*\/?\s*>/i.test(existingOriginalText);
  const normalizedExistingText = normalizeLineBreakMarkup(existingText);
  const normalizedExistingOriginalText = normalizeLineBreakMarkup(existingOriginalText);

  // Handle common cleanup flow: caller normalizes the rendered text value.
  // In this case, prefer normalized originalText so words aren't split by stale wraps.
  if (existingOriginalHasBr && incomingText === normalizedExistingText && normalizedExistingOriginalText) {
    updatedElement.text = normalizedExistingOriginalText;
    updatedElement.originalText = normalizedExistingOriginalText;
  } else {
    updatedElement.originalText = incomingText;
  }
}

// Stores an update and announces it, with the frame members and arrows it
// moved. Returns the stored element, if fitting kept it, and the ids of the
// elements it moved.
function writeUpdate(existingElement: ServerElement, { id, body, updates }: ElementUpdate): { element: ServerElement | undefined; movedIds: string[] } {
  const part = partOf(existingElement);
  if (part && updates.type !== undefined && updates.type !== existingElement.type) {
    throw new Error(`${id} is a ${part}, drawn on a rectangle; delete the element and create it again to change its type`);
  }
  // An update never changes an element's id: the store keys it by that id.
  const { label: labelUpdate, change, risk, riskDetail, colors, id: _id, ...otherUpdates } = updates;
  const touches = (keys: string[]): boolean =>
    keys.some(key => Object.prototype.hasOwnProperty.call(body, key));
  const updatedElement: ServerElement = withNamedColors({
    ...existingElement,
    ...otherUpdates,
    fontFamily: updates.fontFamily !== undefined ? normalizeFontFamily(updates.fontFamily) : existingElement.fontFamily,
    updatedAt: new Date().toISOString(),
    version: (existingElement.version || 0) + 1
  }, {
    strokeColor: touches(['strokeColor']) ? updates.strokeColor : undefined,
    backgroundColor: touches(['backgroundColor']) ? updates.backgroundColor : undefined
  });

  if (touches(['colors'])) updatedElement.customData = withColorMeanings(updatedElement, colors);

  // Whatever stroke a box, a badge or an arrow takes, its words are black, as
  // at creation; an old drawing's coloured words turn black with it. A label
  // the tab already draws black is left alone.
  const blacken = touches(['strokeColor']) && (labelUpdate !== undefined || shownLabelColor(existingElement, updatedElement) !== INK);
  const labelChange = blacken ? { ...labelUpdate, strokeColor: INK } : labelUpdate;
  if (labelChange && updatedElement.type !== 'text') {
    const label = mergeLabel(updatedElement, existingElement.label ?? storedLabelOf(existingElement), labelChange);
    if (label) updatedElement.label = label;
  }
  if (change !== undefined) {
    updatedElement.customData = withChange(updatedElement, change, updatedElement.label?.text ?? storedLabelOf(existingElement)?.text);
    assertHorizontalChange(updatedElement);
  }
  applyRisk(updatedElement, risk, riskDetail);
  const labelChanged = Boolean(labelChange && updatedElement.label);
  if (touches(['frameId']) || updatedElement.type === 'frame') {
    assertFrameMembership([updatedElement], elements);
  }
  if (touches(['evidence'])) assertEvidence([updatedElement], PROJECT_ROOT!);

  if (updatedElement.type === 'frame' && touches(['width', 'height'])) {
    const members = frameMembers(id, elements);
    // The legend is laid out again for the new size.
    clampFrameSize(updatedElement, members.filter(el => legendOf(el) === undefined));
    assertFramesHaveContent([updatedElement, ...members]);
  }

  // A browser-measured size belongs to the old text; without it the frame
  // grows by the estimate until the browser measures again. A text with no
  // size has its x, y at its alignment point, as the agent creates one, so
  // the tab measures the new text around the old one's point.
  if (updatedElement.type === 'text' && !updatedElement.containerId &&
      touches(['text', 'fontSize']) && !touches(['width', 'height'])) {
    const { width, height, textAlign, verticalAlign } = existingElement as ServerElement & { textAlign?: string; verticalAlign?: string };
    if (width && !touches(['x'])) updatedElement.x += textAlign === 'center' ? width / 2 : textAlign === 'right' ? width : 0;
    if (height && !touches(['y'])) updatedElement.y += verticalAlign === 'middle' ? height / 2 : 0;
    delete updatedElement.width;
    delete updatedElement.height;
  }

  // A changed label replaces the stored label text, or export and describe
  // would keep showing the old text until the next browser sync.
  if (labelChanged && updatedElement.label) {
    const label = updatedElement.label;
    const staleTexts = [...elements.values()].filter(el =>
      el.type === 'text' && el.containerId === id &&
      ((el.originalText ?? el.text) !== label.text ||
       (label.fontFamily !== undefined && el.fontFamily !== label.fontFamily) ||
       (label.fontSize !== undefined && el.fontSize !== label.fontSize) ||
       (label.strokeColor !== undefined && el.strokeColor !== label.strokeColor)));
    for (const text of staleTexts) elements.delete(text.id);
    if (staleTexts.length > 0 && Array.isArray(updatedElement.boundElements)) {
      const staleIds = new Set(staleTexts.map(el => el.id));
      updatedElement.boundElements = updatedElement.boundElements.filter(b => !staleIds.has(b.id));
    }
  }

  syncOriginalText(existingElement, updatedElement, updates);
  elements.set(id, updatedElement);

  const { moved, grown } = fitAfterUpdate(elements, existingElement, updatedElement, updates);

  // After everything the update moved, so a legend sits under the drawing as
  // it now is. Fitting may also move a cylinder body's colours onto its line.
  const derived = fitDerived(framesOf([existingElement, updatedElement, ...moved.values(), ...grown]));
  // Fitting removes what it no longer draws, so the element may be gone; its
  // removal goes out with what fitting changed.
  const stored = elements.get(id);

  // Broadcast to all connected clients
  if (stored) {
    const message: ElementUpdatedMessage = {
      type: 'element_updated',
      element: labelChanged ? stored : withoutLabel(stored)
    };
    broadcast(message);
  }
  broadcastWrite([], { ...derived, changed: derived.changed.filter(el => el.id !== id) });
  // As stored now: fitting may have replaced an element the update moved.
  const sent = new Set([id, ...derived.added, ...derived.changed.map(el => el.id)]);
  broadcastUpdated([...moved.keys(), ...grown.map(frame => frame.id)]
    .filter(movedId => !sent.has(movedId))
    .flatMap(movedId => elements.get(movedId) ?? []));
  return { element: stored, movedIds: [...moved.keys(), ...movedAnnotationIds(derived)] };
}

// Clear all elements (must be before /:id route)
function clearElements(): void {
  elements.clear();
  deletedRisks.clear();
  drawingRevisions.afterAgentWrite(elements, new Set());
  broadcast({
    type: 'canvas_cleared',
    timestamp: new Date().toISOString()
  });
}

app.delete('/api/elements/clear', (req: Request, res: Response) => {
  try {
    const count = elements.size;
    clearElements();

    logger.info(`Canvas cleared: ${count} elements removed`);

    res.json({
      success: true,
      message: `Cleared ${count} elements`,
      count
    });
  } catch (error) {
    logger.error('Error clearing canvas:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Delete element
app.delete('/api/elements/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const base = takeBaseRevisions(req);

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Element ID is required'
      });
    }

    const target = elements.get(id);
    if (!target) {
      return res.status(404).json({
        success: false,
        error: `Element with ID ${id} not found`
      });
    }
    if (refuseDerivedWrite(res, { deleteIds: [id] })) return;
    const touched = framesOf([target]);
    if (refuseStaleWrite(res, base, touched)) return;

    const { deletedIds, movedIds } = writeDelete(target);
    const children = deletedIds.length - 1;

    res.json({
      success: true,
      message: target.type === 'frame' && children > 0
        ? `Element ${id} and its ${children} children deleted successfully`
        : `Element ${id} deleted successfully`,
      deletedIds,
      layoutProblems: layoutProblemsFor(movedIds, elements),
      revisions: revisionsAfterWrite(touched)
    });
  } catch (error) {
    logger.error('Error deleting element:', error);
    res.status(error instanceof z.ZodError ? 400 : 500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Removes an element and announces it. Returns the removed ids.
function writeDelete(target: ServerElement) {
  // A frame takes its drawing with it, and any other element its label.
  // Children go first: a child announced after its frame would point at a
  // missing frame in the browser. Labels go before their containers for the
  // same reason.
  const members = target.type === 'frame'
    ? frameMembers(target.id, elements).reverse()
    : [...elements.values()].filter(el => el.type === 'text' && el.containerId === target.id);
  const deletedIds = [...members.map(el => el.id), target.id];
  // A label a frame takes along may belong to a box in another drawing.
  const touched = framesOf([target, ...members]);
  for (const elementId of deletedIds) {
    elements.delete(elementId);
    const message: ElementDeletedMessage = {
      type: 'element_deleted',
      elementId
    };
    broadcast(message);
  }
  // A part's line goes with its body; a deleted line alone comes back, and
  // so does a legend element.
  const derived = fitDerived(touched);
  broadcastWrite([], derived);
  return { deletedIds, movedIds: movedAnnotationIds(derived) };
}

// Query elements with filters
app.get('/api/elements/search', (req: Request, res: Response) => {
  try {
    const { type, x_min, x_max, y_min, y_max, ...filters } = req.query;
    // The agent's query never finds the legend the server draws.
    let results = Array.from(elements.values()).filter(el => legendOf(el) === undefined);

    // Filter by type if specified
    if (type && typeof type === 'string') {
      results = results.filter(element => element.type === type);
    }

    // Filter by bounding box if specified
    if (x_min !== undefined || x_max !== undefined || y_min !== undefined || y_max !== undefined) {
      const xMin = x_min !== undefined ? Number(x_min) : -Infinity;
      const xMax = x_max !== undefined ? Number(x_max) : Infinity;
      const yMin = y_min !== undefined ? Number(y_min) : -Infinity;
      const yMax = y_max !== undefined ? Number(y_max) : Infinity;

      results = results.filter(el =>
        el.x >= xMin &&
        el.x <= xMax &&
        el.y >= yMin &&
        el.y <= yMax
      );
    }

    // Apply additional exact-match filters
    if (Object.keys(filters).length > 0) {
      results = results.filter(element => {
        return Object.entries(filters).every(([key, value]) => {
          return (element as any)[key] === value;
        });
      });
    }

    res.json({
      success: true,
      elements: results,
      count: results.length
    });
  } catch (error) {
    logger.error('Error querying elements:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Get element by ID
app.get('/api/elements/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        error: 'Element ID is required'
      });
    }

    const element = elements.get(id);

    if (!element) {
      return res.status(404).json({
        success: false,
        error: `Element with ID ${id} not found`
      });
    }

    res.json({
      success: true,
      element: element
    });
  } catch (error) {
    logger.error('Error fetching element:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Helper: compute edge point for an element given a direction toward a target
function computeEdgePoint(
  el: ServerElement,
  targetCenterX: number,
  targetCenterY: number
): { x: number; y: number } {
  const cx = el.x + (el.width || 0) / 2;
  const cy = el.y + (el.height || 0) / 2;
  const dx = targetCenterX - cx;
  const dy = targetCenterY - cy;

  if (el.type === 'diamond') {
    // Diamond edge: use diamond geometry (rotated square)
    const hw = (el.width || 0) / 2;
    const hh = (el.height || 0) / 2;
    if (dx === 0 && dy === 0) return { x: cx, y: cy + hh };
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    // Scale factor to reach diamond edge
    const scale = (absDx / hw + absDy / hh) > 0
      ? 1 / (absDx / hw + absDy / hh)
      : 1;
    return { x: cx + dx * scale, y: cy + dy * scale };
  }

  if (el.type === 'ellipse') {
    // Ellipse edge: parametric intersection
    const a = (el.width || 0) / 2;
    const b = (el.height || 0) / 2;
    if (dx === 0 && dy === 0) return { x: cx, y: cy + b };
    const angle = Math.atan2(dy, dx);
    return { x: cx + a * Math.cos(angle), y: cy + b * Math.sin(angle) };
  }

  // Rectangle: find intersection with edges
  const hw = (el.width || 0) / 2;
  const hh = (el.height || 0) / 2;
  if (dx === 0 && dy === 0) return { x: cx, y: cy + hh };
  const angle = Math.atan2(dy, dx);
  const tanA = Math.tan(angle);
  // Check if ray intersects top/bottom edge or left/right edge
  if (Math.abs(tanA * hw) <= hh) {
    // Intersects left or right edge
    const signX = dx >= 0 ? 1 : -1;
    return { x: cx + signX * hw, y: cy + signX * hw * tanA };
  } else {
    // Intersects top or bottom edge
    const signY = dy >= 0 ? 1 : -1;
    return { x: cx + signY * hh / tanA, y: cy + signY * hh };
  }
}

// Helper: resolve arrow bindings in a batch
function resolveArrowBindings(
  batchElements: ServerElement[],
  batchMap = new Map(batchElements.map(el => [el.id, el]))
): void {
  // Also check existing elements for cross-batch references, without copying
  // the whole store on every write
  const elementMap = { get: (id: string) => batchMap.get(id) ?? elements.get(id) };

  for (const el of batchElements) {
    if (el.type !== 'arrow' && el.type !== 'line') continue;
    const { start: startRef, end: endRef } = el;

    if (!startRef && !endRef) continue;

    const startEl = startRef ? elementMap.get(startRef.id) : undefined;
    const endEl = endRef ? elementMap.get(endRef.id) : undefined;

    // Calculate arrow path from edge to edge
    const startCenter = startEl
      ? { x: startEl.x + (startEl.width || 0) / 2, y: startEl.y + (startEl.height || 0) / 2 }
      : { x: el.x, y: el.y };
    const endCenter = endEl
      ? { x: endEl.x + (endEl.width || 0) / 2, y: endEl.y + (endEl.height || 0) / 2 }
      : { x: el.x + 100, y: el.y };

    const GAP = 8;
    const startPt = startEl
      ? computeEdgePoint(startEl, endCenter.x, endCenter.y)
      : startCenter;
    const endPt = endEl
      ? computeEdgePoint(endEl, startCenter.x, startCenter.y)
      : endCenter;

    // Apply gap: move start point slightly away from source, end point slightly away from target
    const startDx = endPt.x - startPt.x;
    const startDy = endPt.y - startPt.y;
    const startDist = Math.sqrt(startDx * startDx + startDy * startDy) || 1;
    const endDx = startPt.x - endPt.x;
    const endDy = startPt.y - endPt.y;
    const endDist = Math.sqrt(endDx * endDx + endDy * endDy) || 1;

    const finalStart = {
      x: startPt.x + (startDx / startDist) * GAP,
      y: startPt.y + (startDy / startDist) * GAP
    };
    const finalEnd = {
      x: endPt.x + (endDx / endDist) * GAP,
      y: endPt.y + (endDy / endDist) * GAP
    };

    // Set arrow position and points
    el.x = finalStart.x;
    el.y = finalStart.y;
    el.points = [[0, 0], [finalEnd.x - finalStart.x, finalEnd.y - finalStart.y]];

    // Do NOT delete `start` and `end` here.
    // Excalidraw's frontend `convertToExcalidrawElements` method looks for these exact properties
    // to calculate mathematically sound `startBinding`, `endBinding`, `focus`, `gap`, and `boundElements`.
  }
}

// After a shape's geometry changes, recompute every arrow bound to it so the
// visual connection follows the shape — bindings are otherwise only resolved
// at creation time, which left arrows floating at stale coordinates when
// update/align/distribute moved their endpoints. Returns the re-routed arrows.
function rerouteBoundArrows(movedId: string, store: Map<string, ServerElement>): ServerElement[] {
  const rerouted: ServerElement[] = [];
  store.forEach(el => {
    if (el.type !== 'arrow' && el.type !== 'line') return;
    if (el.start?.id !== movedId && el.end?.id !== movedId) return;
    resolveArrowBindings([el], store);
    el.updatedAt = new Date().toISOString();
    el.version = (el.version || 0) + 1;
    rerouted.push(el);
  });
  return rerouted;
}

function fitAfterUpdate(
  store: Map<string, ServerElement>, before: ServerElement, after: ServerElement, update: ElementUpdate['updates']
) {
  const moved = new Map<string, ServerElement>();
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  if (after.type === 'frame' && (dx || dy)) {
    const members = frameMembers(after.id, store);
    moveFrameMembers(members, dx, dy, after.updatedAt!);
    for (const el of members) moved.set(el.id, el);
  }
  const geometryChanged = ['x', 'y', 'width', 'height'].some(key => key in update);
  if (geometryChanged && after.type !== 'arrow' && after.type !== 'line') {
    for (const id of [after.id, ...moved.keys()]) {
      for (const arrow of rerouteBoundArrows(id, store)) moved.set(arrow.id, arrow);
    }
  }
  const resized = [...moved.values()];
  if (after.type !== 'frame' && FRAME_FIT_KEYS.some(key => key in update)) resized.push(after);
  return { moved, grown: growFramesOf(resized, store) };
}

function buildCreatedElement({ change, risk, riskDetail, colors, ...params }: z.infer<typeof CreateElementSchema>): ServerElement {
  const element = {
    id: params.id || generateId(),
    ...(params.type === 'frame' ? { name: null } : {}),
    ...params,
    fontFamily: normalizeFontFamily(params.fontFamily),
    ...(params.label ? {
      label: { ...params.label, fontFamily: normalizeFontFamily(params.label.fontFamily), strokeColor: params.label.strokeColor ?? labelStrokeColorFor(params) }
    } : {}),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 1
  } as ServerElement;
  if (element.label && element.label.strokeColor === undefined) delete element.label.strokeColor;
  if (change !== undefined) element.customData = withChange(element, change, element.label?.text);
  applyRisk(element, risk, riskDetail);
  if (colors !== undefined) element.customData = withColorMeanings(element, colors);
  return element;
}

// What each fill means belongs to the drawing, so it is kept on the frame,
// in customData: the tab and saved files keep it as they keep the frame.
function withColorMeanings(element: ServerElement, input: unknown): ServerElement['customData'] {
  if (element.type !== 'frame') {
    throw new Error(`colors belong to a frame: what each fill means is the drawing's. Set them on the frame${element.frameId ? ` ${element.frameId}` : ''}, not on ${element.id}`);
  }
  const colors = parseColorMeanings(input);
  const { colors: _old, ...archdraw } = element.customData?.archdraw ?? {};
  return { ...element.customData, archdraw: colors ? { ...archdraw, colors } : archdraw };
}

function assertHorizontalChange(el: ServerElement): void {
  if (el.type !== 'arrow' || typeof el.customData?.archdraw?.change !== 'string') return;
  if (!Array.isArray(el.points) || !isHorizontal(el.points)) {
    throw new Error(`${el.id}: an unlabelled change arrow must be horizontal`);
  }
}

// Validates frame membership and evidence before anything is stored, so a bad
// request creates nothing. Returns the existing frames that grew to fit new
// children, and what fitting the parts and legends changed.
function storeCreatedElements(
  created: ServerElement[],
  options: { copy?: boolean } = {}
): { grownFrames: ServerElement[]; derived: DerivedChange } {
  assertFrameMembership(created, elements);
  assertFramesHaveContent(created);
  if (!options.copy) assertEvidence(created, PROJECT_ROOT!);
  const touched = framesOfCreated(created);
  // Resolve arrow bindings (computes positions, startBinding, endBinding, boundElements)
  resolveArrowBindings(created);
  if (!options.copy) created.forEach(assertHorizontalChange);
  for (const el of created) {
    deletedRisks.delete(el.id);
    elements.set(el.id, el);
  }
  const grownFrames = fitAfterCreate(elements, created);
  return { grownFrames, derived: fitDerived(touched) };
}

function fitAfterCreate(store: Map<string, ServerElement>, created: ServerElement[]): ServerElement[] {
  for (const frame of created) {
    if (frame.type === 'frame') fitFrame(frame, frameMembers(frame.id, store));
  }
  const createdIds = new Set(created.map(el => el.id));
  return growFramesOf(created, store).filter(frame => !createdIds.has(frame.id));
}

// The drawings new elements touch: their own and those of any elements they replace.
function framesOfCreated(created: ServerElement[]): Set<string> {
  return framesOf(created.flatMap(el => [el, elements.get(el.id)]));
}

// Stores new elements and announces them with the frames that grew to fit.
// Returns them as stored: a copied part line whose body got a new id is
// replaced, not kept.
function writeCreated(created: ServerElement[], options: { copy?: boolean } = {}) {
  const { grownFrames, derived } = storeCreatedElements(created, options);
  const createdIds = created.map(el => el.id);
  broadcastWrite(createdIds, derived);
  broadcastUpdated(grownFrames.filter(frame => !derived.changed.includes(frame)));
  return { stored: createdIds.flatMap(id => elements.get(id) ?? []), movedIds: movedAnnotationIds(derived) };
}

// Changing any of these on a child may push it past its frame's border.
const FRAME_FIT_KEYS = ['x', 'y', 'width', 'height', 'points', 'frameId', 'text', 'fontSize'];

// Grows the frames of the given children until they fit. Returns the frames
// that changed. A legend element is not a child here: fitting the legends
// grows a frame for the legend laid out at the frame's size.
function growFramesOf(children: ServerElement[], store: Map<string, ServerElement>): ServerElement[] {
  const frameIds = new Set(children.map(el => el.frameId).filter((fid): fid is string => !!fid));
  const grown: ServerElement[] = [];
  for (const frameId of frameIds) {
    const frame = store.get(frameId);
    if (frame?.type !== 'frame') continue;
    if (fitFrame(frame, children.filter(el => el.frameId === frameId && legendOf(el) === undefined))) {
      frame.updatedAt = new Date().toISOString();
      frame.version = (frame.version || 0) + 1;
      grown.push(frame);
    }
  }
  return grown;
}

type Label = NonNullable<ServerElement['label']>;
type LabelUpdate = Partial<z.infer<typeof LabelSchema>>;

// After a browser sync a box has no `label`; its label is a bound text.
// A label colour that differs from the box (a note's dark text) is kept.
function storedLabelOf(container: ServerElement, store = elements): Label | undefined {
  const text = [...store.values()].find(el => el.type === 'text' && el.containerId === container.id);
  if (!text) return undefined;
  return {
    text: text.originalText ?? text.text ?? '',
    fontFamily: normalizeFontFamily(text.fontFamily),
    fontSize: text.fontSize,
    ...(text.strokeColor && text.strokeColor !== container.strokeColor ? { strokeColor: text.strokeColor } : {})
  };
}

// The colour a tab draws the element's label in once the update is stored:
// a label the server still holds takes the box's stroke unless it names its
// own; a bound text has its own.
function shownLabelColor(existing: ServerElement, updated: ServerElement): string | undefined {
  if (existing.label) return existing.label.strokeColor ?? updated.strokeColor;
  for (const el of elements.values()) if (el.type === 'text' && el.containerId === existing.id) return el.strokeColor;
  return undefined;
}

// Font and size not named in the update stay as they were. A new label gets
// the defaults. Without text there is no label to change.
function mergeLabel(container: ServerElement, current: Label | undefined, update: LabelUpdate): Label | undefined {
  const base: Partial<Label> = current ?? {
    fontFamily: DEFAULT_FONT_FAMILY,
    fontSize: defaultLabelFontSize(container.type)
  };
  const merged = {
    ...base,
    ...update,
    fontFamily: update.fontFamily !== undefined ? normalizeFontFamily(update.fontFamily) : base.fontFamily
  };
  merged.strokeColor ??= labelStrokeColorFor(container);
  return merged.text === undefined ? undefined : merged as Label;
}

// The browser turns a `label` into a new bound text. An update that did not
// change the label must not send it, or the box ends up with two labels.
function withoutLabel(element: ServerElement): ServerElement {
  const { label: _label, ...rest } = element;
  return rest;
}

function broadcastUpdated(changed: ServerElement[]): void {
  for (const element of changed) {
    broadcast({ type: 'element_updated', element: withoutLabel(element) } as ElementUpdatedMessage);
  }
}

function broadcastDeleted(ids: string[]): void {
  for (const elementId of ids) broadcast({ type: 'element_deleted', elementId } as ElementDeletedMessage);
}

// What the server drew itself after a write: part lines and legends.
interface DerivedChange {
  added: Set<string>;
  changed: ServerElement[];
  removed: string[];
}

const noChange = (): DerivedChange => ({ added: new Set(), changed: [], removed: [] });

function movedAnnotationIds(change: DerivedChange): string[] {
  return change.changed.filter(el => annotationOf(el) !== undefined).map(el => el.id);
}

// Everything the server derives from the drawings, after every write and
// sync: each part's line and each drawing's legend. Every write path calls
// this, so none can leave one of them stale. `scope` names the drawings a
// write touched; the legends of other drawings cannot have changed. A sync
// fits parts and legends itself, around reading the user's change.
function fitDerived(scope: ReadonlySet<string>): DerivedChange {
  const change = noChange();
  fitParts(change);
  fitAnnotationsAndLegends(change, scope);
  return change;
}

function fitAnnotations(change: DerivedChange): LayoutProblem[] {
  const plan = planAnnotations(elements.values());
  if (plan.remove.length || plan.elements.length) applyDerived(plan, change);
  return badgeProblems(plan);
}

// Draws each drawing's legend (core/legend.ts): new legend elements go last,
// a frame grows in place to hold its legend.
function fitAnnotationsAndLegends(change: DerivedChange, scope?: ReadonlySet<string>): LayoutProblem[] {
  const problems = fitAnnotations(change);
  const plan = planLegends(elements, scope);
  if (legendPlanIsEmpty(plan)) return problems;
  applyDerived(plan, change);
  for (const [id, geometry] of plan.frames) {
    const frame = elements.get(id)!;
    Object.assign(frame, geometry, { updatedAt: new Date().toISOString(), version: (frame.version || 0) + 1 });
    change.changed.push(frame);
  }
  return plan.frames.size ? fitAnnotations(change) : problems;
}

function applyDerived(plan: { remove: string[]; elements: ServerElement[] }, change: DerivedChange): void {
  const at = new Date().toISOString();
  for (const id of plan.remove) {
    if (elements.delete(id)) change.removed.push(id);
  }
  for (const el of plan.elements) {
    const existing = elements.get(el.id);
    const next = { createdAt: at, ...existing, ...el, updatedAt: at, version: (existing?.version || 0) + 1 } as ServerElement;
    elements.set(el.id, next);
    if (existing) change.changed.push(next);
    else change.added.add(el.id);
  }
}

// Fits each part's line to its body (core/parts.ts) after any write, so the
// store never keeps a line from before the write. A line the plan names goes
// right under a cylinder body, whose label it would otherwise cover, or right
// over a queue body. BODY_HIT_FILL is a tab's own fill: a scene that carries
// it, from a saved file or an older tab, is stored as transparent.
function fitParts(change: DerivedChange): void {
  const touched = (el: ServerElement): ServerElement =>
    ({ ...el, updatedAt: new Date().toISOString(), version: (el.version || 0) + 1 });
  for (const el of [...elements.values()]) {
    if (el.backgroundColor !== BODY_HIT_FILL) continue;
    const clear = touched({ ...el, backgroundColor: 'transparent' });
    elements.set(el.id, clear);
    change.changed.push(clear);
  }
  const plan = planParts(elements.values());
  if (planIsEmpty(plan)) return;

  for (const [id, fix] of plan.bodies) {
    const body = touched({ ...elements.get(id)!, ...fix });
    // The label would take the body's transparent stroke.
    if (body.label && !body.label.strokeColor) body.label = { ...body.label, strokeColor: labelStrokeColorFor(body) };
    elements.set(id, body);
    change.changed.push(body);
  }
  for (const id of plan.remove) elements.delete(id);
  change.removed.push(...plan.remove);

  const under = new Map<string, ServerElement>();
  const over = new Map<string, ServerElement>();
  for (const { decoration, bodyId, below } of plan.decorations) {
    const existing = elements.get(decoration.id);
    // The line's index is from where it was. Without one, a tab gives it an
    // index for its new place and leaves every other element's as it is.
    const line = touched({ ...existing, ...decoration, index: undefined } as ServerElement);
    (below ? under : over).set(bodyId, line);
    if (existing) change.changed.push(line);
    else change.added.add(line.id);
  }
  if (plan.decorations.length > 0) {
    const placed = new Set(plan.decorations.map(({ decoration }) => decoration.id));
    const order = [...elements.values()].filter(el => !placed.has(el.id));
    elements.clear();
    for (const el of order) {
      const lineUnder = under.get(el.id);
      const lineOver = over.get(el.id);
      if (lineUnder) elements.set(lineUnder.id, lineUnder);
      elements.set(el.id, el);
      if (lineOver) elements.set(lineOver.id, lineOver);
    }
  }
}

// Tells the tabs about a write's new elements and what the server derived.
// New elements come first, in store order, so a part's line keeps its place
// against its body; then the changed ones as stored now. They go out in one
// message, which the tab merges by id: every message makes the tab rebuild
// its scene, and each rebuild moves an arrow's label. A removed element goes
// out on its own, as no message removes several.
function broadcastWrite(createdIds: string[], derived: DerivedChange): void {
  const announce = new Set([...createdIds, ...derived.added]);
  const created = [...elements.values()].filter(el => announce.has(el.id));
  const changed = new Map<string, ServerElement>();
  for (const { id } of derived.changed) {
    const stored = elements.get(id);
    if (stored && !announce.has(id)) changed.set(id, withoutLabel(stored));
  }
  const out = [...created, ...changed.values()];
  if (out.length === 1 && created.length === 1) broadcast({ type: 'element_created', element: created[0]! } as ElementCreatedMessage);
  else if (out.length === 1) broadcast({ type: 'element_updated', element: out[0]! } as ElementUpdatedMessage);
  else if (out.length > 1) broadcast({ type: 'elements_batch_created', elements: out } as BatchCreatedMessage);
  const sent = new Set(createdIds);
  broadcastDeleted(derived.removed.filter(id => !sent.has(id)));
}

// Batch create elements
app.post('/api/elements/batch', (req: Request, res: Response) => {
  try {
    const base = takeBaseRevisions(req);
    // replace: a restore, which takes the place of everything on the canvas.
    const { elements: elementsToCreate, copy, replace } = req.body;

    if (!Array.isArray(elementsToCreate)) {
      return res.status(400).json({
        success: false,
        error: 'Expected an array of elements'
      });
    }

    const schema = copy === true ? CopiedElementSchema : CreateElementSchema;
    const parsed: ServerElement[] = elementsToCreate
      .map(elementData => buildCreatedElement(schema.parse(elementData)));
    const createdElements = copy === true ? withoutCopiedLegends(parsed.filter(el => !annotationOf(el))) : parsed;
    if (refuseDerivedWrite(res, { created: createdElements })) return;
    const touched = framesOfCreated(createdElements);
    if (refuseStaleWrite(res, base, touched)) return;
    const staleEvidence = copy === true ? findEvidenceProblems(createdElements, PROJECT_ROOT!) : [];
    // Only now, so a restore refused above leaves the canvas as it was.
    if (replace === true) clearElements();
    const { stored, movedIds } = writeCreated(createdElements, { copy: copy === true });
    const revisions = revisionsAfterWrite(touched);

    // Restore, import and copy put back a drawing as it was; they draw nothing.
    res.json({
      success: true,
      elements: stored,
      count: stored.length,
      staleEvidence,
      layoutProblems: copy === true ? [] : layoutProblemsFor([...createdElements.map(el => el.id), ...movedIds], elements),
      revisions
    });
  } catch (error) {
    logger.error('Error batch creating elements:', error);
    res.status(400).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Creates, updates and deletes elements in one write, in that order. Every
// drawing it touches is checked before anything is stored, so a drawing the
// user changed refuses all of it. An update or delete may name an element
// this write creates.
app.post('/api/elements/apply', (req: Request, res: Response) => {
  try {
    const base = takeBaseRevisions(req);
    const { create = [], update = [], delete: remove = [] } = req.body ?? {};
    if (!Array.isArray(create) || !Array.isArray(update) || !Array.isArray(remove)) {
      return res.status(400).json({
        success: false,
        error: 'Expected create, update and delete to be arrays'
      });
    }

    const created: ServerElement[] = create.map(data => buildCreatedElement(CreateElementSchema.parse(data)));
    const updates: ElementUpdate[] = update.map(body => {
      const parsed = UpdateElementSchema.parse(body);
      return { id: parsed.id, body, updates: parsed };
    });
    const deleteIds = z.array(z.string()).parse(remove);
    if (refuseDerivedWrite(res, { created, updates, deleteIds })) return;

    const createdById = new Map(created.map(el => [el.id, el]));
    const target = (id: string): ServerElement | undefined => createdById.get(id) ?? elements.get(id);
    const touched = new Set([
      ...framesOfCreated(created),
      ...updates.flatMap(u => [...framesOfUpdate(target(u.id), u)]),
      ...framesOf(deleteIds.map(target))
    ]);
    // Before a missing element: the user may have deleted it, and the agent
    // must read the drawing again either way.
    if (refuseStaleWrite(res, base, touched)) return;
    const missing = [...updates.map(u => u.id), ...deleteIds].find(id => !target(id));
    if (missing !== undefined) {
      return res.status(404).json({
        success: false,
        error: `Element with ID ${missing} not found`
      });
    }
    const needsHorizontalArrowCheck = updates.some(u => typeof u.updates.change === 'string');
    const preview = new Map<string, ServerElement>();
    if (needsHorizontalArrowCheck) {
      for (const [id, el] of elements) preview.set(id, { ...el });
      const copies = created.map(el => ({ ...el }));
      for (const el of copies) preview.set(el.id, el);
      resolveArrowBindings(copies, preview);
      fitAfterCreate(preview, copies);
    } else if (updates.some(u => u.updates.label || u.updates.change !== undefined)) {
      for (const [id, el] of elements) preview.set(id, el);
      for (const el of created) preview.set(el.id, el);
    }
    for (const u of updates) {
      const previous = preview.get(u.id) ?? target(u.id)!;
      const { label, change, risk, riskDetail, ...fields } = u.updates;
      const el = { ...previous, ...fields } as ServerElement;
      syncOriginalText(previous, el, u.updates);
      if (label) el.label = mergeLabel(el, previous.label ?? storedLabelOf(previous, preview), label);
      if (change !== undefined) {
        el.customData = withChange(el, change, el.label?.text ?? storedLabelOf(el, preview)?.text);
        assertHorizontalChange(el);
      }
      applyRisk(el, risk, riskDetail);
      preview.set(u.id, el);
      if (needsHorizontalArrowCheck) fitAfterUpdate(preview, previous, el, u.updates);
      if (Object.prototype.hasOwnProperty.call(u.body, 'colors')) withColorMeanings(el, u.updates.colors);
    }

    const stored: ServerElement[] = [];
    const updated: ServerElement[] = [];
    const deletedIds: string[] = [];
    const writtenIds = created.map(el => el.id);
    try {
      if (created.length > 0) {
        const result = writeCreated(created);
        stored.push(...result.stored);
        writtenIds.push(...result.movedIds);
      }
      for (const u of updates) {
        const existing = elements.get(u.id);
        if (!existing) throw new Error(`Element with ID ${u.id} not found`);
        const { element, movedIds } = writeUpdate(existing, u);
        if (element) updated.push(element);
        writtenIds.push(u.id, ...movedIds);
      }
      for (const id of deleteIds) {
        const existing = elements.get(id);
        // Gone already: an earlier part of this write removed it, as a frame takes its members.
        if (existing) {
          const result = writeDelete(existing);
          deletedIds.push(...result.deletedIds);
          writtenIds.push(...result.movedIds);
        }
      }
    } catch (error) {
      // What was stored before the error is the agent's write, not the user's.
      revisionsAfterWrite(touched);
      throw error;
    }
    const revisions = revisionsAfterWrite(touched);

    res.json({
      success: true,
      elements: stored,
      updated,
      deletedIds,
      layoutProblems: layoutProblemsFor(writtenIds, elements),
      revisions
    });
  } catch (error) {
    logger.error('Error applying element changes:', error);
    res.status(400).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Convert Mermaid diagram to Excalidraw elements
app.post('/api/elements/from-mermaid', (req: Request, res: Response) => {
  try {
    const { mermaidDiagram, config } = req.body;

    if (!mermaidDiagram || typeof mermaidDiagram !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Mermaid diagram definition is required'
      });
    }

    logger.info('Received Mermaid conversion request', {
      diagramLength: mermaidDiagram.length,
      hasConfig: !!config
    });

    // Broadcast to all WebSocket clients to process the Mermaid diagram
    broadcast({
      type: 'mermaid_convert',
      mermaidDiagram,
      config: config || {},
      timestamp: new Date().toISOString()
    });

    // Return the diagram for frontend processing
    res.json({
      success: true,
      mermaidDiagram,
      config: config || {},
      message: 'Mermaid diagram sent to frontend for conversion.'
    });
  } catch (error) {
    logger.error('Error processing Mermaid diagram:', error);
    res.status(400).json({
      success: false,
      error: (error as Error).message
    });
  }
});

function syncRisk(target: ServerElement, sourceId: string | null | undefined, previous: ReadonlyMap<string, ServerElement>): void {
  const annotation = target.customData?.archdraw;
  delete annotation?.riskDetail;
  const removed = deletedRisks.get(target.id);
  deletedRisks.delete(target.id);
  if (!annotation?.risk || sourceId === null) return;

  const original = previous.get(target.id);
  if (sourceId === target.id) {
    if (!original) {
      if (removed && removed.summary === annotation.risk) target.riskDetail = removed.detail;
      return;
    }
    // A drag can arrive after the agent rewrote the risk. The linked tab
    // edits geometry, never the server's summary or detail.
    const current = original.customData?.archdraw?.risk;
    if (current) annotation.risk = current;
    else delete annotation.risk;
  }
  // Only a new ID may inherit a different target's detail.
  const source = original ?? (sourceId ? previous.get(sourceId) : undefined);
  if (source?.riskDetail && source.customData?.archdraw?.risk === annotation.risk) {
    target.riskDetail = source.riskDetail;
  }
}

// Sync elements from frontend (overwrite sync)
app.post('/api/elements/sync', (req: Request, res: Response) => {
  try {
    const { elements: frontendElements, timestamp } = req.body;

    logger.info(`Sync request received: ${frontendElements.length} elements`, {
      timestamp,
      elementCount: frontendElements.length
    });

    // Validate input data
    if (!Array.isArray(frontendElements)) {
      return res.status(400).json({
        success: false,
        error: 'Expected elements to be an array'
      });
    }

    // The tab names the elements the user changed since the server last had
    // its scene. A drawing is the user's change where one of them left,
    // arrived or changed in what the projection compares.
    const userChangedIds = z.array(z.string()).optional().parse(req.body.userChangedIds);
    const userOwners = userChangedIds &&
      ownersOf(userChangedIds, [elements, new Map(frontendElements.map((el: ServerElement) => [el.id, el]))]);
    const userRecordsBefore = userOwners && recordsOf(elements, userOwners);

    // A tab sends source IDs, never detail text. null breaks the link when
    // opening an embedded image with the same IDs as the editable drawing.
    const sources = z.record(z.string().nullable()).optional().safeParse(req.body.riskSources);
    if (!sources.success) {
      return res.status(400).json({ success: false, error: 'Expected riskSources to map IDs to source IDs or null' });
    }
    const riskSources = new Map(Object.entries(sources.data ?? {}));
    const riskCopies: [string, string | null][] = [];
    const previous = new Map(elements);
    const beforeCount = previous.size;

    // 1. Clear existing memory storage
    elements.clear();
    logger.info(`Cleared existing elements: ${beforeCount} elements removed`);

    // 2. Batch write new data. One timestamp for the whole sync: reading the
    // clock for each element took about a millisecond on a large scene.
    let successCount = 0;
    const syncedAt = new Date().toISOString();

    frontendElements.forEach((element: any, index: number) => {
      try {
        // Ensure element has ID, generate one if missing
        const elementId = element.id || generateId();

        // Add server metadata
        const { evidence: _browserEvidence, riskDetail: _browserDetail, ...browserElement } = element;
        const processedElement: ServerElement = {
          ...browserElement,
          id: elementId,
          syncedAt,
          source: 'frontend_sync',
          syncTimestamp: timestamp,
          version: 1
        };
        const original = previous.get(elementId);
        if (original?.evidence !== undefined) processedElement.evidence = original.evidence;
        const sourceId = riskSources.get(elementId);
        syncRisk(processedElement, sourceId, previous);
        if (sourceId && sourceId !== elementId) {
          riskCopies.push([elementId, processedElement.riskDetail ?? null]);
        }

        // Store to memory
        elements.set(elementId, processedElement);
        successCount++;

      } catch (elementError) {
        logger.warn(`Failed to process element ${index}:`, elementError);
      }
    });

    for (const id of userChangedIds ?? []) {
      const removed = previous.get(id);
      if (!elements.has(id) && removed?.riskDetail) {
        deletedRisks.set(id, { summary: removed.customData?.archdraw?.risk, detail: removed.riskDetail });
      }
    }

    // The tab fits parts as the user edits; this catches a tab that did not.
    // Parts are fitted before the user's change is read, so a line the server
    // redraws is never the user's change. Legends are fitted after it, so
    // neither is a legend nor the size its frame grows to.
    const derived = noChange();
    fitParts(derived);
    const userFrames = userRecordsBefore && changedDrawings(userRecordsBefore, recordsOf(elements, userOwners!));
    const layoutProblems = fitAnnotationsAndLegends(derived);
    drawingRevisions.afterSync(elements, userFrames);
    logger.info(`Sync completed: ${successCount}/${frontendElements.length} elements synced`);

    // 3. Broadcast sync event to all WebSocket clients
    broadcast({
      type: 'elements_synced',
      count: successCount,
      timestamp: new Date().toISOString(),
      source: 'manual_sync',
      // The tab that sent it knows it; every other tab learns its scene is no longer the server's.
      syncId: typeof req.body.syncId === 'string' ? req.body.syncId : undefined
    });
    broadcastWrite([], derived);

    // 4. Return sync results
    res.json({
      success: true,
      message: `Successfully synced ${successCount} elements`,
      count: successCount,
      syncedAt: new Date().toISOString(),
      beforeCount,
      afterCount: elements.size,
      ...(riskCopies.length && { riskCopies: Object.fromEntries(riskCopies) }),
      layoutProblems
    });

  } catch (error) {
    logger.error('Sync error:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message,
      details: 'Internal server error during sync operation'
    });
  }
});

// ─── Files API (for image elements) ───────────────────────────
// GET all files
app.get('/api/files', (_req: Request, res: Response) => {
  const filesObj: Record<string, ExcalidrawFile> = {};
  files.forEach((f, id) => { filesObj[id] = f; });
  res.json({ files: filesObj });
});

// POST add/update files (batch)
app.post('/api/files', (req: Request, res: Response) => {
  const body = req.body;
  const fileList: ExcalidrawFile[] = Array.isArray(body) ? body : (body?.files || []);
  for (const f of fileList) {
    if (f.id && f.dataURL) {
      files.set(f.id, { id: f.id, dataURL: f.dataURL, mimeType: f.mimeType || 'image/png', created: f.created || Date.now() });
    }
  }
  // Broadcast files to connected clients
  broadcast({ type: 'files_added', files: fileList });
  res.json({ success: true, count: fileList.length });
});

// DELETE a file
app.delete('/api/files/:id', (req: Request, res: Response) => {
  const id = req.params.id as string;
  if (files.delete(id)) {
    broadcast({ type: 'file_deleted', fileId: id });
    res.json({ success: true });
  } else {
    res.status(404).json({ success: false, error: `File with ID ${id} not found` });
  }
});

// Image export: request (MCP -> Express -> WebSocket -> Frontend)
interface PendingExport {
  resolve: (data: { format: string; data: string }) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
  collectionTimeout: ReturnType<typeof setTimeout> | null;
  bestResult: { format: string; data: string } | null;
  sentTabs: number;
  errors: number;
}
const pendingExports = new Map<string, PendingExport>();

app.post('/api/export/image', (req: Request, res: Response) => {
  try {
    const { format, background, frame } = req.body;

    if (!format || !['png', 'svg'].includes(format)) {
      return res.status(400).json({
        success: false,
        error: 'format must be "png" or "svg"'
      });
    }

    let frameId: string | undefined;
    if (frame !== undefined) {
      try {
        frameId = findFrame([...elements.values()], String(frame)).id;
      } catch (error) {
        return res.status(400).json({ success: false, error: (error as Error).message });
      }
    }

    if (clients.size === 0) {
      return res.status(503).json({
        success: false,
        error: 'No frontend client connected. Open the canvas in a browser first.'
      });
    }

    const requestId = generateId();

    const exportPromise = new Promise<{ format: string; data: string }>((resolve, reject) => {
      const timeout = setTimeout(() => {
        const pending = pendingExports.get(requestId);
        pendingExports.delete(requestId);
        // If we collected any result during the window, use it
        if (pending?.bestResult) {
          resolve(pending.bestResult);
        } else {
          reject(new Error('Export timed out after 30 seconds'));
        }
      }, 30000);

      pendingExports.set(requestId, { resolve, reject, timeout, collectionTimeout: null, bestResult: null, sentTabs: 0, errors: 0 });
    });

    pendingExports.get(requestId)!.sentTabs = broadcast({
      type: 'export_image_request',
      requestId,
      format,
      background: background ?? true,
      ...(frameId && { frameId })
    });

    exportPromise
      .then(result => {
        res.json({
          success: true,
          format: result.format,
          data: result.data
        });
      })
      .catch(error => {
        res.status(500).json({
          success: false,
          error: (error as Error).message
        });
      });
  } catch (error) {
    logger.error('Error initiating image export:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Image export: result (Frontend -> Express -> MCP)
app.post('/api/export/image/result', (req: Request, res: Response) => {
  try {
    const { requestId, format, data, error } = req.body;

    if (!requestId) {
      return res.status(400).json({
        success: false,
        error: 'requestId is required'
      });
    }

    const pending = pendingExports.get(requestId);
    if (!pending) {
      // Already resolved by another client, or expired — ignore silently
      return res.json({ success: true });
    }

    if (error) {
      logger.warn(`Export error from one client (requestId=${requestId}): ${error}`);
      pending.errors++;
      if (pending.errors >= pending.sentTabs && !pending.bestResult) {
        clearTimeout(pending.timeout);
        pendingExports.delete(requestId);
        pending.reject(new Error(error));
      }
      return res.json({ success: true });
    }

    // Keep the largest response (most complete canvas state wins)
    if (!pending.bestResult || data.length > pending.bestResult.data.length) {
      pending.bestResult = { format, data };
    }

    // Start a short collection window on the first response, then resolve with best
    if (!pending.collectionTimeout) {
      pending.collectionTimeout = setTimeout(() => {
        const p = pendingExports.get(requestId);
        if (p?.bestResult) {
          clearTimeout(p.timeout);
          pendingExports.delete(requestId);
          p.resolve(p.bestResult);
        }
      }, 3000);
    }

    res.json({ success: true });
  } catch (error) {
    logger.error('Error processing export result:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

// Viewport control: request (MCP -> Express -> WebSocket -> Frontend)
interface PendingViewport {
  resolve: (data: { success: boolean; message: string }) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
}
const pendingViewports = new Map<string, PendingViewport>();

const viewportRequestSchema = z.object({
  scrollToContent: z.boolean().optional(),
  scrollToElementIds: z.array(z.string().min(1)).min(1).optional(),
  viewportZoomFactor: z.number().positive().max(1).optional(),
  scrollToElementId: z.string().min(1).optional(),
  zoom: z.number().min(0.1).max(10).optional(),
  offsetX: z.number().optional(),
  offsetY: z.number().optional()
}).superRefine((params, ctx) => {
  const modes = [
    params.scrollToContent === true,
    params.scrollToElementIds !== undefined,
    params.scrollToElementId !== undefined,
    params.zoom !== undefined || params.offsetX !== undefined || params.offsetY !== undefined
  ].filter(Boolean).length;

  if (modes !== 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Specify exactly one viewport mode: scrollToContent, scrollToElementIds, scrollToElementId, or manual zoom/offset'
    });
  }
  if (params.viewportZoomFactor !== undefined &&
      params.scrollToContent !== true &&
      params.scrollToElementIds === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['viewportZoomFactor'],
      message: 'viewportZoomFactor requires scrollToContent or scrollToElementIds'
    });
  }
});

app.post('/api/viewport', (req: Request, res: Response) => {
  try {
    const {
      scrollToContent,
      scrollToElementIds,
      scrollToElementId,
      viewportZoomFactor,
      zoom,
      offsetX,
      offsetY
    } = viewportRequestSchema.parse(req.body);

    if (clients.size === 0) {
      return res.status(503).json({
        success: false,
        error: 'No frontend client connected. Open the canvas in a browser first.'
      });
    }

    const requestId = generateId();

    const viewportPromise = new Promise<{ success: boolean; message: string }>((resolve, reject) => {
      const timeout = setTimeout(() => {
        pendingViewports.delete(requestId);
        reject(new Error('Viewport request timed out after 10 seconds'));
      }, 10000);

      pendingViewports.set(requestId, { resolve, reject, timeout });
    });

    broadcast({
      type: 'set_viewport',
      requestId,
      scrollToContent,
      scrollToElementIds,
      scrollToElementId,
      viewportZoomFactor,
      zoom,
      offsetX,
      offsetY
    });

    viewportPromise
      .then(result => {
        res.json(result);
      })
      .catch(error => {
        res.status(500).json({
          success: false,
          error: (error as Error).message
        });
      });
  } catch (error) {
    logger.error('Error initiating viewport change:', error);
    res.status(error instanceof z.ZodError ? 400 : 500).json({
      success: false,
      error: error instanceof z.ZodError
        ? error.issues.map(issue => issue.message).join('; ')
        : (error as Error).message
    });
  }
});

// Viewport control: result (Frontend -> Express -> MCP)
app.post('/api/viewport/result', (req: Request, res: Response) => {
  try {
    const { requestId, success, message, error } = req.body;

    if (!requestId) {
      return res.status(400).json({
        success: false,
        error: 'requestId is required'
      });
    }

    const pending = pendingViewports.get(requestId);
    if (!pending) {
      return res.json({ success: true });
    }

    if (error || success === false) {
      clearTimeout(pending.timeout);
      pendingViewports.delete(requestId);
      pending.reject(new Error(error || message || 'Viewport update failed'));
      return res.json({ success: true });
    }

    clearTimeout(pending.timeout);
    pendingViewports.delete(requestId);
    pending.resolve({ success: true, message: message || 'Viewport updated' });

    res.json({ success: true });
  } catch (error) {
    logger.error('Error processing viewport result:', error);
    res.status(500).json({
      success: false,
      error: (error as Error).message
    });
  }
});

app.post('/api/save-state', (req: Request, res: Response) => {
  const { path: savedPath, frameIds, elements: savedElements } = req.body ?? {};
  if (typeof savedPath !== 'string' || !path.isAbsolute(savedPath)) {
    return res.status(400).json({ success: false, error: 'An absolute path is required' });
  }
  const saved = Array.isArray(savedElements)
    ? new Map<string, ServerElement>(savedElements.map((el: ServerElement) => [el.id, el]))
    : elements;
  recordSave(saved, savedPath, Array.isArray(frameIds) ? frameIds : undefined);
  res.json({ success: true });
});

app.get('/api/save-state', (req: Request, res: Response) => {
  res.json({ success: true, ...saveStateReport(elements) });
});

function snapshotError(res: Response, error: unknown, action: string) {
  if (error instanceof SnapshotExistsError) {
    return res.status(409).json({ success: false, error: error.message, existing: error.existing });
  }
  if (error instanceof SnapshotNameError) {
    return res.status(400).json({ success: false, error: error.message });
  }
  logger.error(`Error ${action} snapshot:`, error);
  return res.status(500).json({ success: false, error: (error as Error).message });
}

app.post('/api/snapshots', (req: Request, res: Response) => {
  const { name, force } = req.body;
  if (!name || typeof name !== 'string') {
    return res.status(400).json({ success: false, error: 'Snapshot name is required' });
  }
  try {
    const saved = saveSnapshot(PROJECT_ROOT!, name, Array.from(elements.values()), force === true);
    recordSnapshot(elements, saved.name, saved.createdAt);
    logger.info(`Snapshot saved: "${name}" with ${saved.elementCount} elements at ${saved.path}`);
    res.json({ success: true, ...saved });
  } catch (error) {
    snapshotError(res, error, 'saving');
  }
});

app.get('/api/snapshots', (req: Request, res: Response) => {
  try {
    const list = listSnapshots(PROJECT_ROOT!);
    res.json({ success: true, snapshots: list, count: list.length });
  } catch (error) {
    snapshotError(res, error, 'listing');
  }
});

app.get('/api/snapshots/:name', (req: Request, res: Response) => {
  const { name } = req.params;
  try {
    const snapshot = readSnapshot(PROJECT_ROOT!, name!);
    if (!snapshot) {
      return res.status(404).json({ success: false, error: `Snapshot "${name}" not found` });
    }
    res.json({ success: true, snapshot });
  } catch (error) {
    snapshotError(res, error, 'fetching');
  }
});

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
}

// Serve the frontend. The tab title carries the session key so the user can
// tell canvases apart and read the key back to the agent.
app.get('/', (req: Request, res: Response) => {
  const htmlFile = path.join(__dirname, '../dist/frontend/index.html');
  let html: string;
  try {
    html = fs.readFileSync(htmlFile, 'utf-8');
  } catch (err) {
    logger.error('Error serving frontend:', err);
    res.status(404).send('Frontend not found. Please run "npm run build" first.');
    return;
  }
  const title = escapeHtml(`${sessionRecord?.key ?? "canvas"} · archdraw`);
  res.type('html').send(html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`));
});

// Health check endpoint. `service` + `session` are the identity callers check
// before they send this server anything.
app.get('/health', (req: Request, res: Response) => {
  const { drawings } = saveStateReport(elements);
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    elements_count: elements.size,
    websocket_clients: clients.size,
    agent_clients: agentSockets.size,
    unsaved_drawings: drawings.filter(d => d.state === 'unsaved' || d.state === 'missing').length,
    modified_drawings: drawings.filter(d => d.state === 'modified').length,
    service: CANVAS_SERVICE_NAME,
    session: sessionRecord?.key,
    projectRoot: sessionRecord?.projectRoot,
    pid: process.pid
  });
});

app.post('/api/session/end', (req: Request, res: Response) => {
  if (!sessionRecord || req.body?.key !== sessionRecord.key) {
    res.status(400).json({ success: false, error: 'Session key does not match this canvas server' });
    return;
  }
  res.json({ success: true, key: sessionRecord.key });
  setImmediate(() => shutdown('session end'));
});

// Sync status endpoint
app.get('/api/sync/status', (req: Request, res: Response) => {
  res.json({
    success: true,
    elementCount: elements.size,
    timestamp: new Date().toISOString(),
    memoryUsage: {
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024), // MB
      heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024), // MB
    },
    websocketClients: clients.size
  });
});

// Error handling middleware
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// Start server. Port 0 asks the OS for a free port; each canvas session gets
// its own server (ADR-0003).
const PORT = parseInt(process.env.PORT || '0', 10);
const HOST = process.env.HOST || '127.0.0.1';
const PROJECT_ROOT = process.env.ARCHDRAW_PROJECT_ROOT;
const IDLE_TIMEOUT_MS = parseInt(process.env.ARCHDRAW_IDLE_TIMEOUT_MS || String(30 * 60 * 1000), 10);
const LOOPBACK_GUARD_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0', '::']);
const LOOPBACK_ADDRESSES = ['127.0.0.1', '::1'];

let sessionRecord: SessionRecord | null = null;
let idleTimer: NodeJS.Timeout | null = null;
let shuttingDown = false;

// The clock runs while nothing is connected — no browser tab, no attached MCP
// process — not while nothing happens: an open tab keeps the canvas alive.
function updateIdleTimer(): void {
  if (!sessionRecord || shuttingDown) return;
  const connected = clients.size + agentSockets.size;
  if (connected > 0) {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = null;
  } else if (!idleTimer) {
    idleTimer = setTimeout(() => shutdown('no connections'), IDLE_TIMEOUT_MS);
  }
}

function shutdown(reason: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Shutting down canvas server (${reason})`);
  if (sessionRecord) removeSessionRecord(sessionRecord.key);
  for (const ws of [...clients, ...agentSockets]) ws.terminate();
  server.close(() => process.exit(0));
  // Force-exit if open sockets keep the server from closing promptly
  setTimeout(() => process.exit(0), 2000).unref();
}

function formatHostForUrl(host: string): string {
  return host.includes(':') ? `[${host}]` : host;
}

function canConnect(host: string, port: number): Promise<boolean> {
  return new Promise(resolve => {
    let settled = false;
    const socket = net.createConnection({ host, port });

    const finish = (isOpen: boolean): void => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(isOpen);
    };

    socket.setTimeout(250);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

async function findExistingLoopbackListener(port: number): Promise<string | null> {
  for (const host of LOOPBACK_ADDRESSES) {
    if (await canConnect(host, port)) {
      return host;
    }
  }
  return null;
}

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    const address = (error as NodeJS.ErrnoException & { address?: string }).address || HOST;
    logger.error(`Canvas server port ${PORT} is already in use on ${formatHostForUrl(address)}.`);
  } else if (error.code === 'EACCES') {
    logger.error(`Canvas server cannot bind ${formatHostForUrl(HOST)}:${PORT}: permission denied.`);
  } else {
    logger.error('Failed to start canvas server:', error);
  }
  process.exit(1);
});

async function startServer(): Promise<void> {
  if (!PROJECT_ROOT) {
    logger.error(
      'ARCHDRAW_PROJECT_ROOT is not set. Canvas servers are started by `session start --project <path>` ' +
      'or the session_start MCP tool, not directly.'
    );
    process.exit(1);
  }

  if (PORT !== 0 && LOOPBACK_GUARD_HOSTS.has(HOST)) {
    const existingHost = await findExistingLoopbackListener(PORT);
    if (existingHost) {
      logger.error(
        `Refusing to start canvas server on ${formatHostForUrl(HOST)}:${PORT}: ` +
        `${formatHostForUrl(existingHost)}:${PORT} is already listening. ` +
        'This prevents duplicate IPv4/IPv6 canvas servers from splitting state.'
      );
      process.exit(1);
    }
  }

  server.listen(PORT, HOST, () => {
    const port = (server.address() as net.AddressInfo).port;
    // The record is written only after listen succeeds, so a server that never
    // came up leaves nothing behind.
    try {
      sessionRecord = claimSessionRecord({
        port,
        projectRoot: PROJECT_ROOT,
        pid: process.pid,
        startedAt: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Failed to write the canvas session record:', error);
      process.exit(1);
    }
    logger.info(`Canvas session ${sessionRecord.key} running on http://${formatHostForUrl(HOST)}:${port} for ${PROJECT_ROOT}`);

    if (process.send) {
      const ready: CanvasReadyMessage = { type: 'canvas-ready', record: sessionRecord };
      process.send(ready, () => {
        if (process.connected) process.disconnect();
      });
    }
    updateIdleTimer();
  });

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('exit', () => {
    if (sessionRecord) removeSessionRecord(sessionRecord.key);
  });
}

// Start the canvas server only when this file is the process entry point
// (spawned by `session start` / `session_start`). Importing this module must
// never start the server.
if (isMainModule(import.meta.url)) {
  void startServer();
}

export { startServer };
export default app;
