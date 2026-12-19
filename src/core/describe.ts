import { annotationOf } from './annotations.js';
import { ServerElement } from '../types.js';
import { EVIDENCE_TAGS, type Evidence } from './evidence.js';
import { legendOf, meaningsOf } from './legend.js';
import { decorationOf, partColors, partOf } from './parts.js';

// JSON text on one line: JSON leaves the two Unicode line separators as they are.
const LINE_SEPARATORS = new RegExp(`[${String.fromCharCode(0x2028, 0x2029)}]`, 'g');

function onOneLine(value: unknown): string {
  return JSON.stringify(value).replace(LINE_SEPARATORS, separator => `\\u${separator.charCodeAt(0).toString(16)}`);
}

// A restore or an import keeps evidence of any shape. It is laid out as
// `<tag> <path> "<quote>" at <commit>` only when each part can be told from
// the others: a known tag, a path with no space or quote in it, a text quote,
// and a commit of hex digits on code evidence that has both. Anything else is
// shown as stored, so it cannot be read as something it is not.
function isShapedEvidence(evidence: unknown): evidence is Evidence {
  if (typeof evidence !== 'object' || evidence === null || Array.isArray(evidence)) return false;
  const { tag, path, quote, commit } = evidence as Record<string, unknown>;
  return EVIDENCE_TAGS.includes(tag as Evidence['tag'])
    && (path === undefined || (typeof path === 'string' && /^[^\s"]+$/.test(path)))
    && (quote === undefined || typeof quote === 'string')
    && (commit === undefined
      || (tag === 'code' && path !== undefined && quote !== undefined && typeof commit === 'string' && /^[0-9a-f]+$/i.test(commit)));
}

// Build an AI-readable description of the current canvas: element types,
// positions, connections, labels, spatial layout, and bounding box.
export function describeScene(sceneElements: ServerElement[]): string {
  // A part's line is drawn from its body; the body stands for the whole part.
  // The server draws each legend from its drawing.
  const allElements = sceneElements.filter(el => annotationOf(el) === undefined && decorationOf(el) === undefined && legendOf(el) === undefined);
  if (allElements.length === 0) {
    return 'The canvas is empty. No elements to describe.';
  }

  // Count by type
  const typeCounts: Record<string, number> = {};
  for (const el of allElements) {
    typeCounts[el.type] = (typeCounts[el.type] || 0) + 1;
  }

  // Bounding box
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of allElements) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + (el.width || 0));
    maxY = Math.max(maxY, el.y + (el.height || 0));
  }

  // Bound label texts are part of their container, not elements of their own:
  // they are shown on the container's line and never counted.
  const byId = new Map(allElements.map(el => [el.id, el]));
  const labelOf = new Map<string, string>();
  const isLabel = (el: ServerElement): boolean =>
    el.type === 'text' && !!el.containerId && byId.has(el.containerId);
  for (const el of allElements) {
    if (isLabel(el) && el.text) labelOf.set(el.containerId!, el.text);
  }

  const describeElement = (el: ServerElement): string => {
    const parts: string[] = [];
    parts.push(`[${el.id}] ${el.type}`);
    const change = el.customData?.archdraw?.change;
    if (change) parts.push(`change: ${onOneLine(change)}`);
    const risk = el.customData?.archdraw?.risk;
    if (risk) parts.push(`risk: ${onOneLine(risk)}`);
    if (el.riskDetail) parts.push(`riskDetail: ${onOneLine(el.riskDetail)}`);
    const part = partOf(el);
    if (part) parts.push(`part: ${part}`);
    parts.push(`at (${Math.round(el.x)}, ${Math.round(el.y)})`);
    if (el.width || el.height) {
      parts.push(`size ${Math.round(el.width || 0)}x${Math.round(el.height || 0)}`);
    }
    if (el.text) parts.push(`text: "${el.text}"`);
    const label = el.label?.text ?? labelOf.get(el.id);
    if (label) parts.push(`label: "${label}"`);
    const { backgroundColor, strokeColor } = part ? partColors(el) : el;
    if (backgroundColor && backgroundColor !== 'transparent') {
      parts.push(`bg: ${backgroundColor}`);
    }
    if (strokeColor && strokeColor !== '#000000') {
      parts.push(`stroke: ${strokeColor}`);
    }
    if (isShapedEvidence(el.evidence)) {
      const { tag, path, quote, commit } = el.evidence;
      const version = commit === undefined ? undefined : `at ${commit}`;
      parts.push(['evidence:', tag, path, quote === undefined ? undefined : onOneLine(quote), version]
        .filter(part => part !== undefined).join(' '));
    } else if (el.evidence) {
      parts.push(`evidence: ${onOneLine(el.evidence)}`);
    }
    if (el.locked) parts.push('(locked)');
    if (el.groupIds && el.groupIds.length > 0) {
      parts.push(`groups: [${el.groupIds.join(', ')}]`);
    }
    return `    ${parts.join(' | ')}`;
  };

  const sortByPosition = (list: ServerElement[]): ServerElement[] => [...list].sort((a, b) => {
    const rowDiff = Math.floor(a.y / 50) - Math.floor(b.y / 50);
    return rowDiff !== 0 ? rowDiff : a.x - b.x;
  });

  // One drawing = one frame (ADR-0008). Elements in no frame are listed last,
  // as they are: the server does not guess which drawing they belong to.
  const frames = sortByPosition(allElements.filter(el => el.type === 'frame'));
  const frameIds = new Set(frames.map(f => f.id));
  const members = new Map<string, ServerElement[]>(frames.map(f => [f.id, []]));
  const outside: ServerElement[] = [];
  for (const el of allElements) {
    if (el.type === 'frame' || isLabel(el)) continue;
    if (el.frameId && frameIds.has(el.frameId)) members.get(el.frameId)!.push(el);
    else outside.push(el);
  }
  const count = (n: number): string => `${n} element${n === 1 ? '' : 's'}`;

  // Find connections (arrows)
  const arrows = allElements.filter(el => el.type === 'arrow');
  const connectionDescs: string[] = [];
  for (const arrow of arrows) {
    const arrowAny = arrow as any;
    if (arrowAny.startBinding?.elementId || arrowAny.endBinding?.elementId) {
      const from = arrowAny.startBinding?.elementId || '?';
      const to = arrowAny.endBinding?.elementId || '?';
      connectionDescs.push(`  ${from} --> ${to} (arrow: ${arrow.id})`);
    }
  }

  // Build description
  const lines: string[] = [];
  lines.push(`## Canvas Description`);
  lines.push(`Total elements: ${allElements.length}`);
  lines.push(`Types: ${Object.entries(typeCounts).map(([t, c]) => `${t}(${c})`).join(', ')}`);
  lines.push(`Bounding box: (${Math.round(minX)}, ${Math.round(minY)}) to (${Math.round(maxX)}, ${Math.round(maxY)}) = ${Math.round(maxX - minX)}x${Math.round(maxY - minY)}`);
  if (connectionDescs.length > 0) {
    lines.push('');
    lines.push('### Connections:');
    lines.push(...connectionDescs);
  }

  // Groups
  const groupedElements = allElements.filter(el => el.groupIds && el.groupIds.length > 0);
  if (groupedElements.length > 0) {
    const groupMap: Record<string, string[]> = {};
    for (const el of groupedElements) {
      for (const gid of (el.groupIds || [])) {
        if (!groupMap[gid]) groupMap[gid] = [];
        groupMap[gid]!.push(el.id);
      }
    }
    lines.push('');
    lines.push('### Groups:');
    for (const [gid, ids] of Object.entries(groupMap)) {
      lines.push(`  Group ${gid}: [${ids.join(', ')}]`);
    }
  }

  if (frames.length > 0) {
    lines.push('');
    lines.push('### Drawings (frames), elements top-to-bottom, left-to-right:');
    for (const frame of frames) {
      const list = members.get(frame.id)!;
      lines.push(`  Frame "${frame.name ?? ''}" [${frame.id}] at (${Math.round(frame.x)}, ${Math.round(frame.y)}) size ${Math.round(frame.width || 0)}x${Math.round(frame.height || 0)} — ${count(list.length)}`);
      // What its fills mean, so a drawing linked to it can keep the meanings.
      const colors = meaningsOf(frame);
      if (colors.length > 0) lines.push(`    colors: ${colors.map(([color, words]) => `${color} ${words}`).join(', ')}`);
      lines.push(...sortByPosition(list).map(describeElement));
    }
  }

  lines.push('');
  lines.push(frames.length > 0
    ? `### Outside any frame — ${count(outside.length)}:`
    : '### Elements (top-to-bottom, left-to-right):');
  lines.push(...sortByPosition(outside).map(describeElement));

  return lines.join('\n');
}
