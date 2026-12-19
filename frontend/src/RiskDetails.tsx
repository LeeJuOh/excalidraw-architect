import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { AppState, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import { annotationOf } from '../../src/core/annotations'
import { markRiskSource, riskSourceOf, type ServerSceneUpdate } from './utils/scene'
import './RiskDetails.css'

type Scene = readonly ExcalidrawElement[]
type Details = ReadonlyMap<string, { text: string; source: string }>

export function useRiskDetails() {
  // Sync also runs from the socket's first render. It needs the same ids
  // as the latest scene, even between a server write and React's next paint.
  const detailsRef = useRef<Details>(new Map())
  const [details, setDetails] = useState(detailsRef.current)

  function publish(next: Details) {
    detailsRef.current = next
    setDetails(next)
  }

  function receive(update: ServerSceneUpdate) {
    const next = new Map(update.type === 'replace' ? [] : detailsRef.current)
    if (update.type === 'delete') next.delete(update.id)
    else for (const { id, riskDetail } of update.elements) {
      if (riskDetail) next.set(id, { text: riskDetail, source: id })
      else next.delete(id)
    }
    publish(next)
  }

  function duplicate(elements: Scene, previous: Scene) {
    if (!detailsRef.current.size) return
    const existing = new Set(previous.map(el => el.id))
    const next = new Map(detailsRef.current)
    const mapped = elements.map(el => {
      const source = riskSourceOf(el)
      if (!source || existing.has(el.id)) return el
      const detail = next.get(source)
      if (!detail) return el
      // A second duplicate may arrive before the server knows the first.
      next.set(el.id, detail)
      return markRiskSource(el)
    })
    if (next.size === detailsRef.current.size) return
    publish(next)
    return mapped
  }

  function sourcesForSync(elements: Scene) {
    if (!detailsRef.current.size) return
    const sources = new Map<string, string | null>()
    for (const el of elements) {
      const risk = detailsRef.current.get(el.id)
      // An embedded scene can reuse an id but has no live detail.
      if (risk) sources.set(el.id, riskSourceOf(el) === el.id ? risk.source : null)
    }
    return Object.fromEntries(sources)
  }

  function confirmCopies(copies?: Record<string, string | null>) {
    if (!copies) return
    const next = new Map(detailsRef.current)
    for (const [id, text] of Object.entries(copies)) {
      const risk = next.get(id)
      if (!risk || risk.source === id) continue
      if (text === null) next.delete(id)
      else next.set(id, { text, source: id })
    }
    publish(next)
  }

  return { details, receive, duplicate, sourcesForSync, confirmCopies }
}

type Anchor = {
  id: string; detail: string; width: number; height: number
  left: number; right: number; top: number; bottom: number; before: boolean
}

function anchors(elements: Scene, state: AppState, details: Details): Anchor[] {
  const owners = new Set<string>()
  const badges = new Map<string, ExcalidrawElement>()
  const summaries = []
  for (const el of elements) {
    if (el.isDeleted) continue
    if (details.has(el.id) && riskSourceOf(el) === el.id) owners.add(el.id)
    if (el.type === 'rectangle' && annotationOf(el)) badges.set(el.id, el)
    if (el.type === 'text' && el.id.endsWith('~summary')) summaries.push(el)
  }
  const { scrollX, scrollY, zoom, width, height } = state
  const result = []
  for (const el of summaries) {
    const id = annotationOf(el)
    if (!id || !owners.has(id)) continue
    const badge = badges.get(el.id.slice(0, -'~summary'.length))
    const left = (el.x + scrollX) * zoom.value
    const top = (el.y + scrollY) * zoom.value
    result.push({
      id, detail: details.get(id)!.text, width, height, left, top,
      right: left + el.width * zoom.value, bottom: top + el.height * zoom.value,
      before: !!badge && el.x + el.width <= badge.x
    })
  }
  return result
}

function RiskDisclosure({ detail, left, right, top, bottom, before, width, height }: Anchor) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  if (right <= 0 || left >= width || bottom <= 0 || top >= height) return null
  const label = open ? 'Hide risk details' : 'Show risk details'
  const above = top > Math.min(240, height - bottom)
  const side = before ? left - 30 : right + 6
  const x = Math.max(4, Math.min(width - 28, side))
  const y = side === x ? (top + bottom) / 2 - 12 : above ? top - 30 : bottom + 6
  const panelWidth = Math.min(344, width - 16)
  const panelLeft = Math.max(8, Math.min(width - panelWidth - 8, before ? x : x + 24 - panelWidth))
  const edge = above ? Math.min(top, y) - 8 : Math.max(bottom, y + 24) + 8
  return (
    <div className="risk-disclosure">
      <button type="button" style={{ left: x, top: y }}
        title={label} aria-label={label} aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={event => {
          if (event.key === 'Escape') setOpen(false)
        }}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M6 3.5 10.5 8 6 12.5" />
        </svg>
      </button>
      {open && <div id={panelId} className="risk-note" style={{
        left: panelLeft, width: panelWidth, maxHeight: (above ? edge : height - edge) - 8,
        ...(above ? { bottom: height - edge } : { top: edge })
      }}>{detail}</div>}
    </div>
  )
}

export function RiskDetails({ api, details }: { api: ExcalidrawImperativeAPI; details: Details }) {
  const [items, setItems] = useState<Anchor[]>([])
  useLayoutEffect(() => {
    const update = (elements: Scene, state: AppState) => setItems(anchors(elements, state, details))
    update(api.getSceneElements(), api.getAppState())
    return api.onChange(update)
  }, [api, details])
  return <div className="risk-overlay">{items.map(item => <RiskDisclosure key={item.id} {...item} />)}</div>
}
