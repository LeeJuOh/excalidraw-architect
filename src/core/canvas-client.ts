import logger from '../utils/logger.js';
import { ServerElement } from '../types.js';
import { ENABLE_CANVAS_SYNC } from './config.js';
import { CANVAS_SERVICE_NAME, CanvasHealth } from './sessions.js';
import type { SaveState } from './save-state.js';
import type { EvidenceProblem } from './evidence.js';
import type { LayoutProblem } from './layout-check.js';
import { mergeRevisions, type Revisions } from './drawing-revisions.js';

// The canvas session every request goes to. The CLI sets it from --session,
// the MCP process from session_start / session_attach. There is no default.
export interface CanvasTarget {
  key: string;
  url: string;
}

let target: CanvasTarget | null = null;
// How to get a canvas back, worded for the caller's path (CLI or MCP).
let restartHint = '`session start --project <path>`';

// Revisions of the drawings the agent has been shown or has written in this
// session. Every write sends them, so the canvas can refuse one that would
// overwrite a change the user made in the browser since.
let seen: Revisions = {};
let seenKey: string | null = null;

export function setCanvasTarget(next: CanvasTarget | null): void {
  target = next;
  identityVerifiedAt = 0;
  // Detaching sets null; attaching again to the same session keeps what was seen.
  if (next && next.key !== seenKey) {
    seen = {};
    seenKey = next.key;
  }
}

// Writes remember their own revisions. Otherwise call this only where a read
// shows the agent whole drawings (describe, an export answered with the scene,
// the elements resource). An export to a file shows only its path.
// A read of some elements (get, query) must not: the user may have moved
// another box of that drawing. Nor may a read inside a write path (update,
// align, apply), or no write would ever be stale.
export function rememberRevisions(revisions: Revisions | undefined): void {
  if (revisions) mergeRevisions(seen, revisions);
}

export function seenRevisions(): Revisions {
  return { ...seen };
}

export function setRestartHint(hint: string): void {
  restartHint = hint;
}

function currentTarget(): CanvasTarget {
  if (!target) {
    const error = new Error(`No canvas session is selected. Start one with ${restartHint}.`);
    (error as any).code = 'CANVAS_UNREACHABLE';
    throw error;
  }
  return target;
}

export function canvasUrl(): string {
  return currentTarget().url;
}

export function unreachableError(reason: string): Error {
  const { key, url } = currentTarget();
  const error = new Error(
    `The canvas server of session ${key} is not reachable at ${url} (${reason}). ` +
    `Start a new canvas session with ${restartHint} and give the user its URL.`
  );
  (error as any).code = 'CANVAS_UNREACHABLE';
  return error;
}

// fetch() against the selected canvas; a refused connection becomes the
// unreachable error that says how to start a new canvas session.
async function canvasFetch(pathname: string, init?: RequestInit): Promise<Response> {
  const url = `${canvasUrl()}${pathname}`;
  try {
    return await fetch(url, init);
  } catch (error) {
    const name = (error as { name?: string }).name;
    if (name === 'TimeoutError' || name === 'AbortError') throw error;
    const cause = (error as { cause?: { code?: string } }).cause;
    throw unreachableError(cause?.code ?? (error as Error).message);
  }
}

// API Response types
export interface ApiResponse {
  success: boolean;
  element?: ServerElement;
  elements?: ServerElement[];
  message?: string;
  error?: string;
  count?: number;
  staleEvidence?: EvidenceProblem[];
  layoutProblems?: LayoutProblem[];
  revisions?: Revisions;
  updated?: ServerElement[];
  deletedIds?: string[];
}

export interface SyncResponse {
  element?: ServerElement;
  elements?: ServerElement[];
  staleEvidence?: EvidenceProblem[];
  layoutProblems?: LayoutProblem[];
  updated?: ServerElement[];
  deletedIds?: string[];
}

export interface CreatedBatch {
  elements: ServerElement[];
  staleEvidence: EvidenceProblem[];
  layoutProblems: LayoutProblem[];
}

// A drawn element and the layout problems the write left.
export interface WrittenElement {
  element: ServerElement;
  layoutProblems: LayoutProblem[];
}

// Element changes the canvas makes as one write: creates, then updates, then
// deletes. A drawing the user changed refuses all of them.
export interface ElementChanges {
  create?: ServerElement[];
  update?: (Partial<ServerElement> & { id: string })[];
  delete?: string[];
}

// What one write of element changes did, and the layout problems it left.
export interface WrittenChanges {
  created: ServerElement[];
  updated: ServerElement[];
  deletedIds: string[];
  layoutProblems: LayoutProblem[];
}

// Helper functions to sync with Express server (canvas)
// The canvas answered with an error status. 400 (e.g. an invalid frameId) and
// 409 (a drawing the user changed) carry a reason the agent needs, not
// "HTTP server unavailable".
class CanvasHttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// An id may hold "#", "?" or "/"; unescaped, the path would end there.
const elementPath = (id: string): string => `/api/elements/${encodeURIComponent(id)}`;

export async function syncToCanvas(operation: string, data: any): Promise<SyncResponse | null> {
  if (!ENABLE_CANVAS_SYNC) {
    logger.debug('Canvas sync disabled, skipping');
    return null;
  }

  let request: [path: string, method: string, body: object];
  switch (operation) {
    case 'create':
      request = ['/api/elements', 'POST', data];
      break;
    case 'update':
      request = [elementPath(data.id), 'PUT', data];
      break;
    case 'delete':
      request = [elementPath(data.id), 'DELETE', {}];
      break;
    case 'batch_create':
    case 'batch_copy':
      request = ['/api/elements/batch', 'POST', { elements: data, copy: operation === 'batch_copy' }];
      break;
    case 'batch_replace':
      request = ['/api/elements/batch', 'POST', { elements: data, copy: true, replace: true }];
      break;
    case 'apply':
      request = ['/api/elements/apply', 'POST', data];
      break;
    default:
      logger.warn(`Unknown sync operation: ${operation}`);
      return null;
  }

  try {
    logger.debug(`Syncing to canvas: ${operation}`, { pathname: request[0], data });
    const result = await writeJson(...request);
    logger.debug(`Canvas sync successful: ${operation}`, result);
    return result as SyncResponse;
  } catch (error) {
    if (error instanceof CanvasHttpError && (error.status === 400 || error.status === 409)) throw error;
    logger.warn(`Canvas sync failed for ${operation}:`, (error as Error).message);
    // Don't throw - we want MCP operations to work even if canvas is unavailable
    return null;
  }
}

// Helper to sync element creation to canvas.
// Sync disabled = deliberate no-op (echo the input, legacy behavior);
// sync enabled but failed = null, so callers report the failure instead of
// claiming "synced to canvas" for an element that never landed.
export async function createElementOnCanvas(elementData: ServerElement): Promise<WrittenElement | null> {
  if (!ENABLE_CANVAS_SYNC) return { element: elementData, layoutProblems: [] };
  const result = await syncToCanvas('create', elementData);
  return result?.element ? { element: result.element, layoutProblems: result.layoutProblems ?? [] } : null;
}

// Helper to sync element update to canvas
export async function updateElementOnCanvas(elementData: Partial<ServerElement> & { id: string }): Promise<WrittenElement | null> {
  const result = await syncToCanvas('update', elementData);
  return result?.element ? { element: result.element, layoutProblems: result.layoutProblems ?? [] } : null;
}

// Helper to sync element deletion to canvas
export async function deleteElementOnCanvas(elementId: string): Promise<any> {
  const result = await syncToCanvas('delete', { id: elementId });
  return result;
}

// Helper to sync batch creation to canvas (same failure semantics as
// createElementOnCanvas: disabled = echo, failed = null)
export async function batchCreateElementsOnCanvas(
  elementsData: ServerElement[],
  options: { copy?: boolean; replace?: boolean } = {}
): Promise<CreatedBatch | null> {
  if (!ENABLE_CANVAS_SYNC) return { elements: elementsData, staleEvidence: [], layoutProblems: [] };
  const result = await syncToCanvas(options.replace ? 'batch_replace' : options.copy ? 'batch_copy' : 'batch_create', elementsData);
  if (!result?.elements) return null;
  return { elements: result.elements, staleEvidence: result.staleEvidence ?? [], layoutProblems: result.layoutProblems ?? [] };
}

function writtenChanges(data: SyncResponse): WrittenChanges {
  return {
    created: data.elements ?? [],
    updated: data.updated ?? [],
    deletedIds: data.deletedIds ?? [],
    layoutProblems: data.layoutProblems ?? []
  };
}

// Sends element changes as one write (same failure semantics as
// updateElementOnCanvas: null when the canvas is unavailable).
export async function applyChangesOnCanvas(changes: ElementChanges): Promise<WrittenChanges | null> {
  const result = await syncToCanvas('apply', changes);
  return result ? writtenChanges(result) : null;
}

// Helper to fetch element from canvas
export async function getElementFromCanvas(elementId: string): Promise<ServerElement | null> {
  if (!ENABLE_CANVAS_SYNC) {
    logger.debug('Canvas sync disabled, skipping fetch');
    return null;
  }

  try {
    await assertCanvasIdentity();
    const response = await canvasFetch(elementPath(elementId));
    if (!response.ok) {
      logger.warn(`Failed to fetch element ${elementId}: ${response.status}`);
      return null;
    }
    const data = await response.json() as { element?: ServerElement };
    return data.element || null;
  } catch (error) {
    logger.error('Error fetching element from canvas:', error);
    return null;
  }
}

// ---- Typed REST wrappers shared by the MCP server and CLI ----

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  await assertCanvasIdentity();
  const response = await canvasFetch(path, init);
  const data = await response.json().catch(() => null) as any;
  if (!response.ok) {
    const message = data?.error === 'stale_drawing' ? data.message : data?.error;
    throw new CanvasHttpError(message || `HTTP server error: ${response.status} ${response.statusText}`, response.status);
  }
  return data as T;
}

// Every write goes through here. It sends the revisions seen so far and
// remembers the ones it gets back: the agent wrote those drawings itself.
async function writeJson(path: string, method: string, body: object): Promise<ApiResponse> {
  const data = await requestJson<ApiResponse>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, baseRevisions: seen })
  });
  rememberRevisions(data?.revisions);
  return data;
}

export interface ElementsWithRevisions {
  elements: ServerElement[];
  revisions: Revisions;
}

export async function getElementsWithRevisions(): Promise<ElementsWithRevisions> {
  const data = await requestJson<ApiResponse>('/api/elements');
  return { elements: data.elements || [], revisions: data.revisions ?? {} };
}

export async function getElements(): Promise<ServerElement[]> {
  return (await getElementsWithRevisions()).elements;
}

export async function searchElements(queryParams: URLSearchParams): Promise<ServerElement[]> {
  const data = await requestJson<ApiResponse>(`/api/elements/search?${queryParams}`);
  return data.elements || [];
}

export async function clearCanvas(): Promise<ApiResponse> {
  return requestJson<ApiResponse>('/api/elements/clear', { method: 'DELETE' });
}

export async function getFiles(): Promise<Record<string, any>> {
  const data = await requestJson<{ files?: Record<string, any> }>('/api/files');
  return data.files || {};
}

export async function postFiles(files: any[]): Promise<void> {
  await requestJson('/api/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(files)
  });
}

export async function exportImage(format: 'png' | 'svg', background = true, frame?: string): Promise<{ success: boolean; format: string; data: string }> {
  return requestJson('/api/export/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ format, background, frame })
  });
}

export async function setViewport(params: Record<string, unknown>): Promise<{ success: boolean; message?: string }> {
  return requestJson('/api/viewport', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
}

export async function saveSnapshot(name: string, force = false): Promise<any> {
  return requestJson('/api/snapshots', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, force })
  });
}

export async function listSnapshots(): Promise<{ success: boolean; snapshots: any[]; count: number }> {
  return requestJson('/api/snapshots');
}

export async function getSnapshot(name: string): Promise<{ name: string; elements: ServerElement[]; createdAt: string }> {
  const data = await requestJson<{ success: boolean; snapshot: { name: string; elements: ServerElement[]; createdAt: string } }>(
    `/api/snapshots/${encodeURIComponent(name)}`
  );
  return data.snapshot;
}

export async function recordSave(path: string, frameIds?: string[], elements?: ServerElement[]): Promise<void> {
  try {
    await requestJson('/api/save-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, frameIds, elements })
    });
  } catch (error) {
    logger.warn(`Could not record the save of ${path}; it will show as unsaved: ${(error as Error).message}`);
  }
}

export async function getSaveState(): Promise<SaveState | null> {
  try {
    const { drawings, snapshot } = await requestJson<SaveState>('/api/save-state');
    return { drawings, snapshot };
  } catch (error) {
    logger.warn(`Could not read the save state: ${(error as Error).message}`);
    return null;
  }
}

export async function sendMermaid(mermaidDiagram: string, config?: Record<string, unknown>): Promise<ApiResponse> {
  return requestJson('/api/elements/from-mermaid', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mermaidDiagram, config })
  });
}

// ---- Strict CRUD variants (throw on failure) ----
// syncToCanvas deliberately swallows errors so MCP tools degrade gracefully;
// the CLI wants hard failures with real error messages instead.

export async function updateElementStrict(element: Partial<ServerElement> & { id: string }): Promise<WrittenElement> {
  const data = await writeJson(elementPath(element.id), 'PUT', element);
  return { element: data.element!, layoutProblems: data.layoutProblems ?? [] };
}

export async function getElementStrict(id: string): Promise<ServerElement> {
  const data = await requestJson<ApiResponse>(elementPath(id));
  if (!data.element) {
    throw new Error(`Element ${id} not found`);
  }
  return data.element;
}

export async function applyChangesStrict(changes: ElementChanges): Promise<WrittenChanges> {
  return writtenChanges(await writeJson('/api/elements/apply', 'POST', changes));
}

export async function batchCreateElementsStrict(
  elements: ServerElement[],
  options: { copy?: boolean; replace?: boolean } = {}
): Promise<CreatedBatch> {
  const data = await writeJson('/api/elements/batch', 'POST', { elements, copy: options.copy === true, replace: options.replace === true });
  return { elements: data.elements || [], staleEvidence: data.staleEvidence ?? [], layoutProblems: data.layoutProblems ?? [] };
}

export function foreignServiceError(): Error {
  const { key, url } = currentTarget();
  const error = new Error(
    `Something is answering at ${url} but it is not the canvas server of session ${key} ` +
    `(that session has ended and another service took the port). ` +
    `Start a new canvas session with ${restartHint}.`
  );
  (error as any).code = 'CANVAS_UNREACHABLE';
  return error;
}

// Revalidating identity gate in front of every /api request: mutations must
// not reach a foreign service squatting on the canvas port. The verification
// is cached only briefly (burst-coalescing TTL) so a long-lived MCP server
// re-checks identity after its verified canvas goes away — a service swapped
// onto the port is refused within seconds, while batch operations (group =
// many concurrent reads) share a single probe instead of stampeding
// /health. Note this is defense-in-depth against accidents, not a security
// boundary: local processes can always reach a loopback port directly.
const IDENTITY_TTL_MS = 3000;
let identityVerifiedAt = 0;
let identityProbe: Promise<void> | null = null;

async function assertCanvasIdentity(): Promise<void> {
  if (Date.now() - identityVerifiedAt < IDENTITY_TTL_MS) return;

  if (!identityProbe) {
    identityProbe = (async () => {
      try {
        let response: Response;
        try {
          response = await fetch(`${canvasUrl()}/health`, { signal: AbortSignal.timeout(1500) });
        } catch (error) {
          // Fail CLOSED on timeout: a listener that accepts connections but
          // never answers /health could still be a foreign service that
          // would accept /api mutations.
          const name = (error as { name?: string })?.name;
          if (name === 'TimeoutError' || name === 'AbortError') {
            const timeoutError = new Error(
              `The service at ${canvasUrl()} did not answer the /health identity probe within 1500ms — ` +
              `refusing to send it requests.`
            );
            (timeoutError as any).code = 'CANVAS_UNREACHABLE';
            throw timeoutError;
          }
          // Connection-level unreachable (refused/reset/DNS): canvas is down
          // or booting — let the actual request fail with its own error.
          // Deliberately not marked verified, so the next call re-probes.
          return;
        }

        // SOMETHING answered. Only a 200 with our identity payload may pass —
        // a 404 or an HTML page here is a foreign service, not a down canvas.
        let health: CanvasHealth | null = null;
        try {
          health = await response.json() as CanvasHealth;
        } catch { /* non-JSON body: foreign */ }

        if (!response.ok || health?.service !== CANVAS_SERVICE_NAME || health.session !== currentTarget().key) {
          throw foreignServiceError();
        }
        identityVerifiedAt = Date.now();
      } finally {
        identityProbe = null;
      }
    })();
  }

  return identityProbe;
}

export async function getHealth(timeoutMs = 2000): Promise<CanvasHealth> {
  const response = await canvasFetch('/health', { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`);
  }
  return await response.json() as CanvasHealth;
}

export async function getSyncStatus(): Promise<Record<string, unknown>> {
  return requestJson('/api/sync/status');
}
