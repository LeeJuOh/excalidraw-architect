import React, { useState, useEffect, useRef } from 'react'
import {
  Excalidraw,
  convertToExcalidrawElements,
  CaptureUpdateAction,
  elementsOverlappingBBox,
  exportToBlob,
  exportToSvg
} from '@excalidraw/excalidraw'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { convertMermaidToExcalidraw, DEFAULT_MERMAID_CONFIG } from './utils/mermaidConverter'
import { cleanElementForExcalidraw, prepareServerScene, assertScenePreserved, withLabelFrameIds, withoutBodyHitFill, withDeletedFrames, withoutDeletedFrames, mergeServerElement, fitParts } from './utils/scene'
import type { ServerElement } from './utils/scene'
import { loadSceneFonts } from './utils/fonts'
import type { MermaidConfig } from '@excalidraw/mermaid-to-excalidraw'

// Type definitions
type ExcalidrawAPIRefValue = ExcalidrawImperativeAPI;

interface WebSocketMessage {
  type: string;
  format?: 'png' | 'svg';
  background?: boolean;
  frameId?: string;
  element?: ServerElement;
  elements?: ServerElement[];
  elementId?: string;
  count?: number;
  timestamp?: string;
  source?: string;
  syncId?: string;
  mermaidDiagram?: string;
  config?: MermaidConfig;
  requestId?: string;
  scrollToContent?: boolean;
  scrollToElementId?: string;
  scrollToElementIds?: string[];
  viewportZoomFactor?: number;
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
}

interface ApiResponse {
  success: boolean;
  elements?: ServerElement[];
  element?: ServerElement;
  files?: Record<string, unknown>;
  count?: number;
  error?: string;
  message?: string;
}

type SyncStatus = 'idle' | 'syncing' | 'success' | 'error';
type SceneLoadStatus = 'loading' | 'ready' | 'failed';
const AUTO_SYNC_DEBOUNCE_MS = 1200;
const SCENE_MUTATIONS = new Set([
  'element_created', 'element_updated', 'element_deleted', 'elements_batch_created'
]);
// An export waits behind earlier scenes so it shows them.
const FONT_GATED_MESSAGES = new Set([...SCENE_MUTATIONS, 'initial_elements', 'canvas_cleared', 'export_image_request']);

function App(): JSX.Element {
  const [excalidrawAPI, setExcalidrawAPI] = useState<ExcalidrawAPIRefValue | null>(null)
  // Ref so WS message handlers (captured in stale closures) always see the latest API instance
  const excalidrawAPIRef = useRef<ExcalidrawAPIRefValue | null>(null)
  useEffect(() => {
    excalidrawAPIRef.current = excalidrawAPI
  }, [excalidrawAPI])
  const [isConnected, setIsConnected] = useState<boolean>(false)
  const websocketRef = useRef<WebSocket | null>(null)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light'
    try {
      const saved = window.localStorage?.getItem('excalidraw-canvas-theme')
      if (saved === 'light' || saved === 'dark') return saved
    } catch (error) {
      console.warn('Failed to read theme from localStorage:', error)
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  // Sync state management
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null)
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const syncInFlightRef = useRef<boolean>(false)
  const suppressAutoSyncCountRef = useRef<number>(0)
  // Each element's versionNonce as the server last had it, as far as this tab
  // knows: set when the tab takes a scene from the server and when a sync lands.
  const serverNoncesRef = useRef<Map<string, number>>(new Map())
  // Elements the user changed that no sync has delivered yet. The server
  // counts only their drawings as changed by the user.
  const userChangedIdsRef = useRef<Set<string>>(new Set())
  // Syncs this tab sent that the server has not announced yet.
  const ownSyncIdsRef = useRef<Set<string>>(new Set())
  // Each element's versionNonce when the tab last looked for user changes.
  const seenNoncesRef = useRef<Map<string, number>>(new Map())
  // A hold kept back the sync of an edit: a server change cleared its timer,
  // or the user edited while the hold was on.
  const heldSyncRef = useRef<boolean>(false)
  const userInteractedRef = useRef<boolean>(false)
  const [sceneLoadStatus, setSceneLoadStatus] = useState<SceneLoadStatus>('loading')
  const sceneLoadStatusRef = useRef<SceneLoadStatus>('loading')
  const sceneGenerationRef = useRef(0)
  const sceneFontsRef = useRef<Promise<void>>(Promise.resolve())

  const pauseSceneSync = (status: SceneLoadStatus = 'loading'): number => {
    sceneGenerationRef.current += 1
    sceneLoadStatusRef.current = status
    setSceneLoadStatus(status)
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current)
      autoSyncTimerRef.current = null
    }
    return sceneGenerationRef.current
  }

  const failSceneLoad = (error: unknown, generation = sceneGenerationRef.current): void => {
    if (generation !== sceneGenerationRef.current) return
    console.error('Scene load failed; backend sync is paused:', error)
    pauseSceneSync('failed')
  }

  // Every server scene waits its turn here, so a scene that waits for a font
  // cannot be overtaken by a later one that does not.
  const waitForSceneFonts = (elements: readonly unknown[]): Promise<void> => {
    sceneFontsRef.current = sceneFontsRef.current.then(() => loadSceneFonts(elements))
    return sceneFontsRef.current
  }

  const canSyncScene = (): boolean =>
    sceneLoadStatusRef.current === 'ready' && websocketRef.current?.readyState === WebSocket.OPEN

  const noncesOf = (elements: readonly ExcalidrawElement[]): Map<string, number> =>
    new Map(elements.map(el => [el.id, el.versionNonce]))

  // Marks what the server lacks as the user's. True when an element changed
  // since the last look: an edit, not a scene the tab set and recorded.
  const collectUserChanges = (api: ExcalidrawImperativeAPI): boolean => {
    const server = serverNoncesRef.current
    const seen = seenNoncesRef.current
    const now = new Map<string, number>()
    let edited = false
    for (const el of api.getSceneElementsIncludingDeleted()) {
      now.set(el.id, el.versionNonce)
      if (server.get(el.id) === el.versionNonce) continue
      userChangedIdsRef.current.add(el.id)
      if (seen.get(el.id) !== el.versionNonce) edited = true
    }
    seenNoncesRef.current = now
    return edited
  }

  // Autosync waits while the tab applies a change. The release runs after the
  // React updates the change caused, and the last one gives back a sync the
  // holds kept back.
  const holdAutoSync = (): void => {
    suppressAutoSyncCountRef.current += 1
  }
  const releaseAutoSync = (): void => {
    setTimeout(() => {
      suppressAutoSyncCountRef.current = Math.max(0, suppressAutoSyncCountRef.current - 1)
      if (suppressAutoSyncCountRef.current > 0 || !heldSyncRef.current) return
      heldSyncRef.current = false
      if (userChangedIdsRef.current.size > 0) scheduleAutoSync()
    }, 0)
  }

  const applySceneUpdateWithoutAutoSync = (
    api: ExcalidrawImperativeAPI,
    scene: Parameters<ExcalidrawImperativeAPI['updateScene']>[0]
  ): void => {
    holdAutoSync()
    try {
      // An edit still waiting to sync stays the user's after the tab rewrites the scene.
      collectUserChanges(api)
      api.updateScene(scene)
      serverNoncesRef.current = noncesOf(api.getSceneElementsIncludingDeleted())
      // The scene the tab just set is not an edit made during the hold.
      seenNoncesRef.current = new Map(serverNoncesRef.current)
    } finally {
      releaseAutoSync()
    }
  }

  // The tab's own fit of the parts after a user edit. Unlike a server scene,
  // it does not tell what the server has: an element it rewrote counts as
  // the server's only if the version it replaced did, so an edit still on
  // its way to the server stays the user's.
  const applyOwnFit = (api: ExcalidrawImperativeAPI, elements: readonly ExcalidrawElement[]): void => {
    holdAutoSync()
    try {
      collectUserChanges(api)
      const before = noncesOf(api.getSceneElementsIncludingDeleted())
      api.updateScene({ elements, captureUpdate: CaptureUpdateAction.NEVER })
      const server = serverNoncesRef.current
      for (const el of api.getSceneElementsIncludingDeleted()) {
        const replaced = before.get(el.id)
        if (replaced !== undefined && replaced !== el.versionNonce && server.get(el.id) === replaced) {
          server.set(el.id, el.versionNonce)
        }
      }
    } finally {
      releaseAutoSync()
    }
  }

  // `replaces`: the scene takes the place of the tab's, with any unsent edit.
  const applyServerScene = (
    incoming: readonly Partial<ExcalidrawElement>[],
    generation: number,
    files?: Record<string, unknown>,
    replaces = false
  ): void => {
    const api = excalidrawAPIRef.current
    if (!api || generation !== sceneGenerationRef.current) return
    // Prepare everything before replacing the visible scene. restoreElements()
    // can silently filter elements, so both conversion and API readback need checks.
    const converted = prepareServerScene(incoming)
    // The conversion grows a body to fit a label the server cannot measure,
    // and a line the server adds arrives after the tab's elements.
    const prepared = fitParts(converted) ?? converted
    const previous = api.getSceneElementsIncludingDeleted()
    try {
      if (files) api.addFiles(Object.values(files) as Parameters<typeof api.addFiles>[0])
      applySceneUpdateWithoutAutoSync(api, { elements: prepared, captureUpdate: CaptureUpdateAction.NEVER })
      assertScenePreserved(prepared, api.getSceneElementsIncludingDeleted())
    } catch (error) {
      applySceneUpdateWithoutAutoSync(api, { elements: previous, captureUpdate: CaptureUpdateAction.NEVER })
      throw error
    }
    if (replaces) {
      userChangedIdsRef.current = new Set()
      heldSyncRef.current = false
    }
    sceneLoadStatusRef.current = 'ready'
    setSceneLoadStatus('ready')
  }

  useEffect(() => {
    return () => {
      if (autoSyncTimerRef.current) {
        clearTimeout(autoSyncTimerRef.current)
      }
    }
  }, [])

  // WebSocket connection
  useEffect(() => {
    connectWebSocket()
    return () => {
      sceneGenerationRef.current += 1
      sceneLoadStatusRef.current = 'loading'
      const socket = websocketRef.current
      websocketRef.current = null
      socket?.close()
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
    }
  }, [])

  // Load existing elements when Excalidraw API becomes available
  useEffect(() => {
    if (excalidrawAPI) {
      // initial_elements may arrive before the API exists. HTTP is the fallback;
      // later WebSocket scenes invalidate this request through its generation.
      if (sceneLoadStatusRef.current !== 'ready') void loadExistingElements()
    }
  }, [excalidrawAPI])

  const loadExistingElements = async (): Promise<void> => {
    if (!excalidrawAPIRef.current) return
    const generation = pauseSceneSync()
    try {
      const response = await fetch('/api/elements', { signal: AbortSignal.timeout(10000) })
      const result: ApiResponse = await response.json()
      if (generation !== sceneGenerationRef.current) return
      if (!response.ok || !result.success || !Array.isArray(result.elements)) {
        throw new Error(result.error || 'Invalid scene response')
      }
      const filesResponse = await fetch('/api/files', { signal: AbortSignal.timeout(10000) })
      const filesResult = await filesResponse.json() as ApiResponse
      if (generation !== sceneGenerationRef.current) return
      if (!filesResponse.ok || !filesResult.files) {
        throw new Error('Could not load scene files')
      }
      await waitForSceneFonts(result.elements)
      if (generation !== sceneGenerationRef.current) return
      applyServerScene(result.elements.map(cleanElementForExcalidraw), generation, filesResult.files, true)
    } catch (error) {
      failSceneLoad(error, generation)
    }
  }

  const connectWebSocket = (): void => {
    // Guard CONNECTING too: the mount effect and the excalidrawAPI effect can
    // both run before the first socket opens, orphaning a live duplicate
    // connection whose handlers then process every broadcast twice.
    if (websocketRef.current &&
        (websocketRef.current.readyState === WebSocket.CONNECTING ||
         websocketRef.current.readyState === WebSocket.OPEN)) {
      return
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const wsUrl = `${protocol}//${window.location.host}`

    const socket = new WebSocket(wsUrl)
    websocketRef.current = socket

    socket.onopen = () => {
      if (websocketRef.current !== socket) return
      setIsConnected(true)
      void loadExistingElements()
    }

    socket.onmessage = (event: MessageEvent) => {
      if (websocketRef.current !== socket) return
      try {
        const data: WebSocketMessage = JSON.parse(event.data)
        void handleWebSocketMessage(data)
      } catch (error) {
        failSceneLoad(error)
      }
    }

    socket.onclose = (event: CloseEvent) => {
      if (websocketRef.current !== socket) return
      setIsConnected(false)
      pauseSceneSync()

      // Reconnect after 3 seconds if not a clean close
      if (event.code !== 1000) {
        reconnectTimerRef.current = setTimeout(connectWebSocket, 3000)
      }
    }

    socket.onerror = (error: Event) => {
      if (websocketRef.current !== socket) return
      console.error('WebSocket error:', error)
      setIsConnected(false)
      pauseSceneSync()
    }
  }

  const handleWebSocketMessage = async (data: WebSocketMessage): Promise<void> => {
    const excalidrawAPI = excalidrawAPIRef.current
    if (!excalidrawAPI) {
      return
    }

    // Until a server change is applied, a sync would send the scene from
    // before it, undo it on the server and read as the user's edit.
    const holdsAutoSync = SCENE_MUTATIONS.has(data.type)
    if (holdsAutoSync) {
      holdAutoSync()
      if (autoSyncTimerRef.current) {
        clearTimeout(autoSyncTimerRef.current)
        autoSyncTimerRef.current = null
        heldSyncRef.current = true
      }
    }
    try {
      await applyWebSocketMessage(excalidrawAPI, data)
    } finally {
      if (holdsAutoSync) releaseAutoSync()
    }
  }

  const applyWebSocketMessage = async (excalidrawAPI: ExcalidrawAPIRefValue, data: WebSocketMessage): Promise<void> => {
    if (FONT_GATED_MESSAGES.has(data.type)) {
      await waitForSceneFonts(data.elements ?? (data.element ? [data.element] : []))
    }

    if (SCENE_MUTATIONS.has(data.type) && sceneLoadStatusRef.current !== 'ready') {
      // An incremental event cannot prove that a failed or pending full load
      // was complete. Fetch the current full scene instead of reopening sync.
      void loadExistingElements()
      return
    }

    try {
      const currentElements = withDeletedFrames(excalidrawAPI.getSceneElementsIncludingDeleted())
      const mergeAndApplySceneElements = (incomingElements: Partial<ExcalidrawElement>[]): void => {
        if (incomingElements.length === 0) return

        const incomingById = new Map<string, Partial<ExcalidrawElement>>()
        incomingElements.forEach((element) => {
          if (element.id) {
            incomingById.set(element.id, element)
          }
        })

        const mergedElements: Partial<ExcalidrawElement>[] = currentElements.map((element) => {
          const incoming = incomingById.get(element.id)
          if (!incoming) return element
          incomingById.delete(element.id)
          return mergeServerElement(element, incoming)
        })

        mergedElements.push(...incomingById.values())

        applyServerScene(mergedElements, pauseSceneSync())
      }

      switch (data.type) {
        case 'initial_elements':
          {
            const generation = pauseSceneSync()
            if (!Array.isArray(data.elements)) throw new Error('Invalid initial scene')
            applyServerScene(data.elements.map(cleanElementForExcalidraw), generation, (data as any).files, true)
          }
          break

        case 'files_added':
          if (Array.isArray((data as any).files)) {
            excalidrawAPI.addFiles((data as any).files)
          }
          break

        case 'element_created':
          if (!data.element) throw new Error('Missing created element')
          if (data.element) {
            const cleanedNewElement = cleanElementForExcalidraw(data.element)
            // Rebuild against full scene so text/container bindings remain intact.
            mergeAndApplySceneElements([cleanedNewElement])
          }
          break

        case 'element_updated':
          if (!data.element) throw new Error('Missing updated element')
          if (data.element) {
            const cleanedUpdatedElement = cleanElementForExcalidraw(data.element)
            // Convert with full scene context so text metrics/container placement can refresh.
            mergeAndApplySceneElements([cleanedUpdatedElement])
          }
          break

        case 'element_deleted':
          if (!data.elementId) throw new Error('Missing deleted element ID')
          if (data.elementId) {
            const filteredElements = currentElements.filter(el => el.id !== data.elementId)
            applyServerScene(filteredElements, pauseSceneSync())
          }
          break

        case 'elements_batch_created':
          if (!Array.isArray(data.elements)) throw new Error('Invalid element batch')
          if (data.elements) {
            const cleanedBatchElements = data.elements.map(cleanElementForExcalidraw)
            mergeAndApplySceneElements(cleanedBatchElements)
          }
          break

        case 'elements_synced':
          console.log(`Sync confirmed by server: ${data.count} elements`)
          // Another tab's sync replaced the scene on the server, so this tab no
          // longer knows what the server holds: its next sync names every element.
          if (!data.syncId || !ownSyncIdsRef.current.delete(data.syncId)) serverNoncesRef.current = new Map()
          break

        case 'sync_status':
          console.log(`Server sync status: ${data.count} elements`)
          break

        case 'canvas_cleared':
          console.log('Canvas cleared by server')
          applyServerScene([], pauseSceneSync(), undefined, true)
          break

        case 'export_image_request':
          if (data.requestId) {
            try {
              if (!canSyncScene()) throw new Error('Scene is not fully loaded; export is paused')
              let elements: readonly ExcalidrawElement[] = withoutBodyHitFill(excalidrawAPI.getSceneElements())
              const appState = excalidrawAPI.getAppState()
              const files = excalidrawAPI.getFiles()
              const found = data.frameId ? elements.find(el => el.id === data.frameId) : undefined
              const exportingFrame = found?.type === 'frame' ? found : undefined
              if (data.frameId && !exportingFrame) throw new Error(`Frame ${data.frameId} is not in this tab's scene`)
              if (exportingFrame) {
                // With "Embed scene" on, the PNG and the SVG embed every element they are
                // given, so pass only this frame's, picked as Excalidraw's own frame export does.
                // A label with a null frameId would pass as frameless, so it takes its container's.
                elements = elementsOverlappingBBox({ elements: withLabelFrameIds(elements), bounds: exportingFrame, type: 'overlap' })
                  .filter((el: ExcalidrawElement) => !el.frameId || el.frameId === exportingFrame.id)
              }

              if (data.format === 'svg') {
                const svg = await exportToSvg({
                  elements,
                  appState: {
                    ...appState,
                    exportBackground: data.background !== false
                  },
                  files,
                  exportingFrame
                })
                const svgString = new XMLSerializer().serializeToString(svg)
                await fetch('/api/export/image/result', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    requestId: data.requestId,
                    format: 'svg',
                    data: svgString
                  })
                })
              } else {
                const blob = await exportToBlob({
                  elements,
                  appState: {
                    ...appState,
                    exportBackground: data.background !== false
                  },
                  files,
                  mimeType: 'image/png',
                  exportingFrame
                })
                const reader = new FileReader()
                reader.onload = async () => {
                  try {
                    const resultString = reader.result as string
                    const base64 = resultString?.split(',')[1]
                    if (!base64) {
                      throw new Error('Could not extract base64 data from result')
                    }
                    await fetch('/api/export/image/result', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        requestId: data.requestId,
                        format: 'png',
                        data: base64
                      })
                    })
                  } catch (readerError) {
                    console.error('Image export (FileReader) failed:', readerError)
                    await fetch('/api/export/image/result', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        requestId: data.requestId,
                        error: (readerError as Error).message
                      })
                    }).catch(() => { })
                  }
                }
                reader.onerror = async () => {
                  console.error('FileReader error:', reader.error)
                  await fetch('/api/export/image/result', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      requestId: data.requestId,
                      error: reader.error?.message || 'FileReader failed'
                    })
                  }).catch(() => { })
                }
                reader.readAsDataURL(blob)
              }
            } catch (exportError) {
              console.error('Image export failed:', exportError)
              await fetch('/api/export/image/result', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  requestId: data.requestId,
                  error: (exportError as Error).message
                })
              })
            }
          }
          break

        case 'set_viewport':
          console.log('Received viewport control request', data)
          if (data.requestId) {
            try {
              if (data.scrollToContent) {
                const allElements = excalidrawAPI.getSceneElements()
                if (allElements.length > 0) {
                  excalidrawAPI.scrollToContent(allElements, {
                    fitToViewport: true,
                    viewportZoomFactor: data.viewportZoomFactor,
                    animate: true
                  })
                }
              } else if (data.scrollToElementIds !== undefined) {
                if (!Array.isArray(data.scrollToElementIds) ||
                    data.scrollToElementIds.length === 0 ||
                    !data.scrollToElementIds.every(id => typeof id === 'string' && id.length > 0)) {
                  throw new Error('scrollToElementIds must be a non-empty array of element IDs')
                }
                const allElements = excalidrawAPI.getSceneElements()
                const requestedIds = new Set(data.scrollToElementIds)
                const targetElements = allElements.filter(el => requestedIds.has(el.id))
                const foundIds = new Set(targetElements.map(el => el.id))
                const missingIds = data.scrollToElementIds.filter(id => !foundIds.has(id))
                if (missingIds.length > 0) {
                  throw new Error(`Elements not found for IDs: ${missingIds.join(', ')}`)
                }
                excalidrawAPI.scrollToContent(targetElements, {
                  fitToViewport: true,
                  viewportZoomFactor: data.viewportZoomFactor,
                  animate: true
                })
              } else if (data.scrollToElementId) {
                const allElements = excalidrawAPI.getSceneElements()
                const targetElement = allElements.find(el => el.id === data.scrollToElementId)
                if (targetElement) {
                  excalidrawAPI.scrollToContent([targetElement], { fitToViewport: false, animate: true })
                } else {
                  throw new Error(`Element ${data.scrollToElementId} not found`)
                }
              } else {
                // Direct zoom/scroll control
                const appState: any = {}
                if (data.zoom !== undefined) {
                  appState.zoom = { value: data.zoom }
                }
                if (data.offsetX !== undefined) {
                  appState.scrollX = data.offsetX
                }
                if (data.offsetY !== undefined) {
                  appState.scrollY = data.offsetY
                }
                if (Object.keys(appState).length > 0) {
                  applySceneUpdateWithoutAutoSync(excalidrawAPI, { appState })
                }
              }

              await fetch('/api/viewport/result', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  requestId: data.requestId,
                  success: true,
                  message: 'Viewport updated'
                })
              })
            } catch (viewportError) {
              console.error('Viewport control failed:', viewportError)
              await fetch('/api/viewport/result', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  requestId: data.requestId,
                  error: (viewportError as Error).message
                })
              }).catch(() => { })
            }
          }
          break

        case 'mermaid_convert':
          console.log('Received Mermaid conversion request from MCP')
          if (data.mermaidDiagram) {
            try {
              if (!canSyncScene()) throw new Error('Scene is not fully loaded; Mermaid import is paused')
              const generation = sceneGenerationRef.current
              const result = await convertMermaidToExcalidraw(data.mermaidDiagram, data.config || DEFAULT_MERMAID_CONFIG)
              if (!canSyncScene() || generation !== sceneGenerationRef.current) return

              if (result.error) {
                console.error('Mermaid conversion error:', result.error)
                return
              }

              if (result.elements && result.elements.length > 0) {
                // Regenerate ids so repeated conversions of the same diagram
                // (mermaid emits stable ids like "A", "B") can't collide with
                // elements already on the canvas.
                const convertedElements = convertToExcalidrawElements([...result.elements] as Parameters<typeof convertToExcalidrawElements>[0], { regenerateIds: true })
                // Merge with the existing scene — updateScene() replaces the
                // element list wholesale, and syncToBackend() would otherwise
                // propagate that wipe to the server.
                applySceneUpdateWithoutAutoSync(excalidrawAPI, {
                  elements: [...excalidrawAPI.getSceneElements(), ...convertedElements],
                  captureUpdate: CaptureUpdateAction.IMMEDIATELY
                })

                if (result.files) {
                  excalidrawAPI.addFiles(Object.values(result.files))
                }

                console.log('Mermaid diagram converted successfully:', result.elements.length, 'elements')

                // Sync to backend automatically after creating elements
                await syncToBackend()
              }
            } catch (error) {
              console.error('Error converting Mermaid diagram from WebSocket:', error)
            }
          }
          break

        default:
          console.log('Unknown WebSocket message type:', data.type)
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error, data)
      if (data.type === 'initial_elements' || data.type === 'canvas_cleared' || SCENE_MUTATIONS.has(data.type)) {
        failSceneLoad(error)
      }
    }
  }

  // Data format conversion for backend
  const convertToBackendFormat = (element: ExcalidrawElement): ServerElement => {
    return {
      ...element
    } as ServerElement
  }

  // Format sync time display
  const formatSyncTime = (time: Date | null): string => {
    if (!time) return ''
    return time.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  // Main sync function
  const syncToBackend = async (options: { silent?: boolean } = {}): Promise<void> => {
    const { silent = false } = options
    // Every caller, including manual sync and Mermaid, must respect a failed
    // restore. A user interaction alone is not evidence of a complete scene.
    if (!canSyncScene()) return

    // Read through the ref: WS message handlers attached at mount capture a
    // stale closure where the excalidrawAPI state is still null.
    const api = excalidrawAPIRef.current
    if (!api) {
      console.warn('Excalidraw API not available')
      return
    }

    if (syncInFlightRef.current) {
      return
    }

    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current)
      autoSyncTimerRef.current = null
    }

    syncInFlightRef.current = true
    if (!silent) {
      setSyncStatus('syncing')
    }

    try {
      const activeElements = withoutDeletedFrames(api.getSceneElementsIncludingDeleted())
      console.log(`Syncing ${activeElements.length} elements to backend`)

      // 3. Convert to backend format
      const backendElements = withoutBodyHitFill(withLabelFrameIds(activeElements)).map(convertToBackendFormat)
      collectUserChanges(api)
      const userChangedIds = [...userChangedIdsRef.current]
      const sentNonces = noncesOf(api.getSceneElementsIncludingDeleted())
      const syncId = crypto.randomUUID()
      ownSyncIdsRef.current.add(syncId)

      // 4. Send to backend
      const response = await fetch('/api/elements/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          elements: backendElements,
          timestamp: new Date().toISOString(),
          userChangedIds,
          syncId
        })
      })

      if (response.ok) {
        // The server has the scene as sent. An element the user changed again
        // since keeps its mark; one a server change replaced since does not.
        const now = noncesOf(api.getSceneElementsIncludingDeleted())
        for (const [id, nonce] of sentNonces) {
          if (now.get(id) === nonce) serverNoncesRef.current.set(id, nonce)
        }
        for (const id of userChangedIds) {
          if (now.get(id) === serverNoncesRef.current.get(id)) userChangedIdsRef.current.delete(id)
        }
        const result: ApiResponse = await response.json()
        setLastSyncTime(new Date())
        console.log(`Sync successful: ${result.count} elements synced`)

        if (!silent) {
          setSyncStatus('success')
          // Reset status after 2 seconds
          setTimeout(() => setSyncStatus('idle'), 2000)
        }
      } else {
        const error: ApiResponse = await response.json()
        console.error('Sync failed:', error.error)
        if (!silent) {
          setSyncStatus('error')
        }
      }
    } catch (error) {
      console.error('Sync error:', error)
      if (!silent) {
        setSyncStatus('error')
      }
    } finally {
      syncInFlightRef.current = false
    }
  }

  const scheduleAutoSync = (): void => {
    // Through the ref: WebSocket handlers hold the first render's closure.
    if (!canSyncScene() || !excalidrawAPIRef.current) {
      return
    }
    if (!userInteractedRef.current) {
      return
    }
    if (suppressAutoSyncCountRef.current > 0) {
      return
    }
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current)
    }

    autoSyncTimerRef.current = setTimeout(() => {
      autoSyncTimerRef.current = null
      if (suppressAutoSyncCountRef.current > 0 || syncInFlightRef.current) {
        return
      }
      void syncToBackend({ silent: true })
    }, AUTO_SYNC_DEBOUNCE_MS)
  }

  const clearCanvas = async (): Promise<void> => {
    if (!canSyncScene()) return
    const generation = pauseSceneSync()
    try {
      const response = await fetch('/api/elements/clear', {
        method: 'DELETE', signal: AbortSignal.timeout(10000)
      })
      if (!response.ok) throw new Error('Could not clear the saved canvas')
      // The server broadcasts canvas_cleared. HTTP is a fallback when that
      // message has not arrived; do not overwrite a newer WebSocket scene.
      if (generation === sceneGenerationRef.current) await loadExistingElements()
    } catch (error) {
      failSceneLoad(error, generation)
    }
  }

  return (
    <div className="app" data-theme={theme}>
      {/* Header */}
      <div className="header">
        <h1>Excalidraw Canvas</h1>
        <div className="controls">
          <div className="status">
            <div className={`status-dot ${isConnected ? 'status-connected' : 'status-disconnected'}`}></div>
            <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
          </div>

          {/* Sync Controls */}
          <div className="sync-controls">
            <button
              className={`btn-primary ${syncStatus === 'syncing' ? 'btn-loading' : ''}`}
              onClick={() => void syncToBackend()}
              disabled={syncStatus === 'syncing' || !excalidrawAPI || !isConnected || sceneLoadStatus !== 'ready'}
            >
              {syncStatus === 'syncing' && <span className="spinner"></span>}
              {syncStatus === 'syncing' ? 'Syncing...' : 'Sync to Backend'}
            </button>

            {/* Sync Status */}
            <div className="sync-status">
              {syncStatus === 'success' && (
                <span className="sync-success">✅ Synced</span>
              )}
              {syncStatus === 'error' && (
                <span className="sync-error">❌ Sync Failed</span>
              )}
              {lastSyncTime && syncStatus === 'idle' && (
                <span className="sync-time">
                  Last sync: {formatSyncTime(lastSyncTime)}
                </span>
              )}
            </div>
          </div>

          <button className="btn-secondary" onClick={clearCanvas} disabled={!isConnected || sceneLoadStatus !== 'ready'}>Clear Canvas</button>
        </div>
      </div>

      {sceneLoadStatus !== 'ready' && (
        <div className="scene-load-status" role={sceneLoadStatus === 'failed' ? 'alert' : 'status'}>
          <span>{sceneLoadStatus === 'failed'
            ? 'Canvas could not be loaded. Sync is paused to protect your saved scene.'
            : 'Loading canvas. Sync is paused until the scene is ready.'}</span>
          {sceneLoadStatus === 'failed' && (
            <button className="btn-secondary" onClick={() => void loadExistingElements()}>Retry loading</button>
          )}
        </div>
      )}

      {/* Canvas Container */}
      <div className="canvas-container">
        <div
          onPointerDownCapture={() => {
            userInteractedRef.current = true
          }}
          onKeyDownCapture={() => {
            userInteractedRef.current = true
          }}
          style={{ width: '100%', height: '100%' }}
        >
          <Excalidraw
            viewModeEnabled={sceneLoadStatus !== 'ready'}
            excalidrawAPI={(api: ExcalidrawAPIRefValue) => setExcalidrawAPI(api)}
            onChange={(_elements, appState) => {
              if (appState?.theme && appState.theme !== theme) {
                setTheme(appState.theme)
                try {
                  window.localStorage?.setItem('excalidraw-canvas-theme', appState.theme)
                } catch (error) {
                  console.warn('Failed to save theme to localStorage:', error)
                }
              }
              const api = excalidrawAPIRef.current
              if (!api || sceneLoadStatusRef.current !== 'ready') return
              // React can report a scene the tab set itself after the
              // suppression count has run out. Only a change the server lacks syncs.
              const edited = collectUserChanges(api)
              if (userChangedIdsRef.current.size === 0) return
              if (edited && suppressAutoSyncCountRef.current > 0) heldSyncRef.current = true
              scheduleAutoSync()
              // applyServerScene fits a server scene's parts. A user edit is
              // fitted here, after the sync above is scheduled, and the fit
              // itself schedules none.
              const fitted = fitParts(api.getSceneElementsIncludingDeleted())
              if (fitted) applyOwnFit(api, fitted)
            }}
            onLinkOpen={(element, event) => {
              // Excalidraw reads only absolute URLs as element links, so a relative "?element=<id>" would open a new tab.
              const match = element.link?.match(/[?&]element=([^&#]+)/)
              if (!match) return
              const api = excalidrawAPIRef.current
              if (!api) return
              const target = api.getSceneElements().find((el) => el.id === decodeURIComponent(match[1]))
              if (!target) return
              event.preventDefault()
              api.scrollToContent([target], { fitToContent: true, animate: true })
            }}
            initialData={{
              elements: [],
              appState: {
                theme,
                currentItemFontFamily: 6,
                currentItemFontSize: 16
              }
            }}
          />
        </div>
      </div>
    </div>
  )
}

export default App
