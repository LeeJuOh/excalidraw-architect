// node ledger.mjs <run folder>... : looks for the user's past complaints in scene.json
import fs from 'node:fs';
import path from 'node:path';
for (const dir of process.argv.slice(2)) {
  const els = JSON.parse(fs.readFileSync(path.join(dir, 'scene.json'), 'utf8'));
  const text = e => e.label?.text ?? e.originalText ?? e.text ?? '';
  const words = e => text(e) || text(els.find(t => t.containerId === e.id) ?? {});
  const mine = els.filter(e => !/~legend/.test(e.id));
  const own = mine.filter(e => !/~(risk|change)~/.test(e.id));
  const cards = own.filter(e => e.type === 'rectangle' && Math.round(e.height) === 36 && /f1f3f5/i.test(e.backgroundColor ?? ''));
  const arrows = own.filter(e => e.type === 'arrow');
  const bound = own.filter(e => ['rectangle', 'ellipse', 'diamond'].includes(e.type));
  const bottom = Math.max(...arrows.map(a => a.y + Math.max(...(a.points ?? [[0, 0]]).map(p => p[1] ?? p.y ?? 0))),
    ...arrows.flatMap(a => [a.startElementId ?? a.start?.id ?? a.startBinding?.elementId, a.endElementId ?? a.end?.id ?? a.endBinding?.elementId])
      .map(id => bound.find(b => b.id === id)).filter(Boolean).map(b => b.y + b.height));
  const inCard = t => own.some(b => b.type === 'rectangle' && b !== t && b.y > bottom - 5 && t.x >= b.x - 2 && t.x <= b.x + b.width && t.y >= b.y - 2 && t.y <= b.y + b.height);
  const notes = own.filter(e => e.type === 'text' && !e.containerId && e.y > bottom + 2 && !inCard(e));
  const stores = own.filter(e => e.part === 'cylinder' || e.customData?.archdraw?.part === 'cylinder' || e.customData?.part === 'cylinder');
  const groups = own.filter(e => e.type === 'rectangle' && /f1f3f5/i.test(e.backgroundColor ?? '') && e.height > 60);
  const changes = arrows.map(a => [a.id, a.change ?? a.customData?.archdraw?.change ?? a.customData?.change]).filter(c => c[1]);
  const both = changes.filter(([, c]) => Array.isArray(c) && new Set(c.map(x => x.kind)).size > 1);
  const risks = mine.filter(e => /~risk~\d+~*~summary/.test(e.id));
  const checks = fs.existsSync(path.join(dir, 'checks.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'checks.json'), 'utf8')) : {};
  console.log(`\n== ${dir.split('/').slice(-3).join('/')}  ${checks.model ?? ''} ${checks.seconds ?? '?'}s exclude=${checks.exclude}`);
  console.log('read      ', [...(checks.skillFilesRead ?? []).map(f => f.split('/').pop()), ...(checks.resourcesRead ?? [])].join(', '));
  console.log('counts    ', `boxes ${bound.length} arrows ${arrows.length} cards ${cards.length} groups ${groups.length}`, groups.map(words).filter(Boolean).join(' | '));
  console.log('stores    ', stores.map(e => words(e).replace(/\n/g, ' / ')).join(' || ') || '-');
  console.log('RISK word ', mine.filter(e => /RISK ·/.test(text(e))).length ? 'BAD letters' : 'ok', '| sentences:', risks.map(r => `${text(r)} (${Math.round(r.x)},${Math.round(r.y)})`).join(' || ') || '-');
  console.log('NEW+REMOVED on one arrow', both.length ? 'CHECK ' + both.map(([id, c]) => id + ' ' + JSON.stringify(c)).join(' ; ') : 'none');
  console.log('change text in labels', arrows.filter(a => /\b(NEW|CHANGED|REMOVED)\b/.test(words(a))).length || 'none');
  console.log('condition frames', own.filter(e => e.type === 'text' && /^(opt|alt|loop)\b/.test(text(e))).map(text).join(' | ') || '-', '| filled boxes holding a condition:', bound.filter(e => /^(opt|alt|loop|if)\b/.test(words(e)) && (e.backgroundColor ?? 'transparent') !== 'transparent').length);
  console.log('notes below', notes.length, notes.map(n => text(n).slice(0, 90)).join(' || '));
}
