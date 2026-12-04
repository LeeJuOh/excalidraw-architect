// THROWAWAY detection core, shared by variant A (Node) and variant B (tab).
// Plain script: defines globalThis.ProtoCore so it can be injected in a page.
(function () {
  const SHAPES = new Set(['rectangle', 'ellipse', 'diamond', 'image']);
  const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

  const shareGroup = (a, b) => a.groups.length > 0 && a.groups.some(g => b.groups.includes(g));
  const contains = (o, i, tol = 0.5) =>
    i.x >= o.x - tol && i.y >= o.y - tol && i.x + i.w <= o.x + o.w + tol && i.y + i.h <= o.y + o.h + tol;
  const inter = (a, b) => ({
    w: Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
    h: Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  });

  // Sort-and-sweep over x, so the big scene stays O(n log n + pairs).
  function pairs(list, visit) {
    const s = [...list].sort((a, b) => a.x - b.x);
    for (let i = 0; i < s.length; i++) {
      const a = s[i];
      for (let j = i + 1; j < s.length && s[j].x < a.x + a.w; j++) {
        const b = s[j];
        if (b.y < a.y + a.h && a.y < b.y + b.h) visit(a, b);
      }
    }
  }

  function detect(items) {
    const byId = new Map(items.map(it => [it.id, it]));
    const findings = [];
    const shapes = items.filter(it => it.kind === 'shape');
    const texts = items.filter(it => it.kind === 'text' || it.kind === 'label');

    // 1. shape-shape overlap: neither contains the other, no shared group
    pairs(shapes, (a, b) => {
      if (shareGroup(a, b)) return;
      const r = inter(a, b);
      if (r.w < 1 || r.h < 1) return;
      if (contains(a, b) || contains(b, a)) return;
      findings.push({ kind: 'overlap', ids: [a.id, b.id], by: [Math.round(r.w), Math.round(r.h)] });
    });

    // 2. bound label does not fit (box grows or a Latin word is split)
    for (const t of texts) {
      if (t.kind === 'label' && t.labelIssue && (t.labelIssue.grew > 0.5 || t.labelIssue.midword)) {
        findings.push({ kind: 'label', ids: [t.containerId], grew: Math.round(t.labelIssue.grew), midword: t.labelIssue.midword });
      }
    }

    // 3. member sticks out of its frame (Excalidraw clips it at the border)
    for (const it of items) {
      if (it.kind === 'frame' || it.kind === 'label' || !it.frameId) continue;
      const f = byId.get(it.frameId);
      if (!f) continue;
      const out = Math.max(f.x - it.x, f.y - it.y, it.x + it.w - (f.x + f.w), it.y + it.h - (f.y + f.h));
      if (out >= 1) findings.push({ kind: 'frame', ids: [it.id], frame: f.id, by: Math.round(out) });
    }

    // 4. free text or label overlaps another element
    const others = items.filter(it => it.kind === 'shape' || it.kind === 'text' || it.kind === 'label');
    pairs(others, (a, b) => {
      const ta = a.kind !== 'shape', tb = b.kind !== 'shape';
      if (!ta && !tb) return;
      if (shareGroup(a, b)) return;
      if (a.containerId === b.id || b.containerId === a.id) return;
      const r = inter(a, b);
      if (r.w < 1 || r.h < 1) return;
      if (ta && tb) { findings.push({ kind: 'text', ids: [a.id, b.id], by: [Math.round(r.w), Math.round(r.h)] }); return; }
      const t = ta ? a : b, s = ta ? b : a;
      if (t.kind === 'label') return; // label vs shape: its container overlap is check 1
      if (contains(s, t)) return; // annotation inside a shape is fine
      findings.push({ kind: 'text', ids: [t.id, s.id], by: [Math.round(r.w), Math.round(r.h)] });
    });
    return findings;
  }

  // An inserted line break between two Latin word characters = split word.
  function midwordFromWrapped(text, original) {
    if (!text || !original || text === original) return false;
    let i = 0;
    for (let j = 0; j < text.length; j++) {
      if (text[j] === '\n' && original[i] !== '\n') {
        let skipped = false;
        while (i < original.length && /\s/.test(original[i]) && original[i] !== '\n') { i++; skipped = true; }
        const prev = original[i - 1] || '', next = original[i] || '';
        if (!skipped && prev && next && !CJK.test(prev) && !CJK.test(next) && /[\p{L}\p{N}_]/u.test(prev) && /[\p{L}\p{N}_]/u.test(next)) return true;
        continue;
      }
      if (text[j] === original[i]) i++;
      else { while (i < original.length && original[i] !== text[j]) i++; i++; }
    }
    return false;
  }

  function linearBox(e) {
    const xs = e.points.map(p => p[0]), ys = e.points.map(p => p[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    return { x: e.x + minX, y: e.y + minY, w: Math.max(...xs) - minX, h: Math.max(...ys) - minY };
  }

  // Variant B geometry: what Excalidraw actually laid out in the tab.
  // `declared` = {id: [w, h]} the server sent, to see a box the tab grew.
  function fromTab(els, declared) {
    const items = [];
    const byId = new Map(els.map(e => [e.id, e]));
    for (const e of els) {
      if (e.isDeleted) continue;
      const groups = e.groupIds || [];
      if (e.type === 'frame' || e.type === 'magicframe') { items.push({ id: e.id, kind: 'frame', x: e.x, y: e.y, w: e.width, h: e.height, groups }); continue; }
      if (e.type === 'arrow' || e.type === 'line' || e.type === 'freedraw') { items.push({ id: e.id, kind: 'linear', ...linearBox(e), frameId: e.frameId, groups }); continue; }
      if (e.type === 'text' && e.containerId) {
        const c = byId.get(e.containerId);
        if (!c || c.type === 'arrow' || c.type === 'line') continue;
        const d = declared[c.id];
        const grew = d ? Math.max(c.height - d[1], c.width - d[0], 0) : 0;
        items.push({ id: c.id + '#label', kind: 'label', x: e.x, y: e.y, w: e.width, h: e.height, frameId: c.frameId, containerId: c.id, groups: c.groupIds || [],
          labelIssue: { grew, midword: midwordFromWrapped(e.text, e.originalText) } });
        continue;
      }
      if (e.type === 'text') { items.push({ id: e.id, kind: 'text', x: e.x, y: e.y, w: e.width, h: e.height, frameId: e.frameId, groups }); continue; }
      if (SHAPES.has(e.type)) items.push({ id: e.id, kind: 'shape', type: e.type, x: e.x, y: e.y, w: e.width, h: e.height, frameId: e.frameId, groups });
    }
    return items;
  }

  globalThis.ProtoCore = { detect, fromTab, midwordFromWrapped, linearBox, SHAPES };
})();
