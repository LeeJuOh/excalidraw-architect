#!/usr/bin/env node
// Reads the scenes a real-check.mjs run saved and counts, per drawing, what
// the 12D rules ask for. It reads labels only; whether a role or a kind is
// the right one for the code is for a person to judge from the picture.
//
//   node judge.mjs <run dir> [<run dir> …]
//
// Per drawing it prints:
//   boxes               nodes with a label (badges, cards, groups, legend left out)
//   noSecondLine        nodes whose label is one line: no role
//   numbered            contracts numbered on arrows: "① refunds"
//   cards               cards under the drawing: "① refunds table"
//   numberWithoutCard   a number on an arrow with no card of that number and name
//   cardWithoutArrow    a card whose number is on no arrow
//   cardRows            rows the cards stand in
//   cardsNotGrouped     cards whose band and texts share no group
//   sameNameKinds       names that two cards share, with their kinds
//   asyncNoNumber       async lines that name a contract with no number (HTTP paths left out)
//   fourLines           arrow labels of four lines or more
//   numberAlone         arrow labels where a number stands at the end of a line, parted from its name

import fs from 'node:fs';
import path from 'node:path';

const NUMBER = /^([①-⑳])\s*(.+)$/;
const lines = el => String(el.label?.text ?? el.text ?? '').split('\n').map(line => line.trim()).filter(Boolean);
const isLegend = el => String(el.id).includes('~legend') || el.customData?.archdraw?.legendOf;
const BADGES = new Set(['NEW', 'CHANGED', 'REMOVED', 'AGENT', 'RISK', 'DEFECT']);

function judge(elements) {
  const out = {};
  const frames = elements.filter(el => el.type === 'frame');
  // The tab stores a label as a text bound to its element; the server stores it on the element.
  const bound = new Map(elements.filter(el => el.type === 'text' && el.containerId).map(el => [el.containerId, el]));
  const labelLines = el => (bound.has(el.id) ? lines(bound.get(el.id)) : lines(el));
  for (const frame of frames) {
    const own = elements.filter(el => el.frameId === frame.id && !isLegend(el) && !el.isDeleted);
    const cardBands = own.filter(el => el.type === 'rectangle' && el.backgroundColor === '#f1f3f5' && Math.round(el.height) === 36);
    // A card's texts stand on its band. A card with fields has a white body under the band.
    const onBand = (band, el) => el.x >= band.x && el.x <= band.x + band.width && el.y >= band.y - 2 && el.y <= band.y + band.height;
    const cardGroups = new Set(cardBands.flatMap(el => el.groupIds ?? []));
    const inCard = el => cardBands.includes(el) || (el.groupIds ?? []).some(g => cardGroups.has(g));
    const nodes = own.filter(el => ['rectangle', 'ellipse', 'diamond'].includes(el.type) && !inCard(el))
      .map(el => ({ el, text: labelLines(el) }))
      .filter(({ el, text }) => text.length > 0 && !BADGES.has(text[0]) && !(el.backgroundColor === '#f1f3f5' && el.strokeColor === '#ced4da'));
    const arrows = own.filter(el => el.type === 'arrow').map(el => labelLines(el)).filter(text => text.length > 0);

    const numbered = new Map();
    for (const text of arrows) for (const line of text) {
      // The sequence form puts the number after `async · `, and two contracts can share a line.
      for (const part of line.split(' · ')) {
        const m = part.trim().match(NUMBER);
        if (m) numbered.set(`${m[1]} ${m[2]}`, true);
      }
    }
    const cards = [];
    const freeTexts = own.filter(el => el.type === 'text' && !el.containerId);
    for (const band of cardBands) {
      const texts = freeTexts.filter(el => onBand(band, el)).sort((a, b) => a.x - b.x);
      const head = texts.find(el => NUMBER.test(String(el.text)));
      if (!head) continue;
      const [, n, name] = String(head.text).match(NUMBER);
      const kind = texts.find(el => el !== head);
      const grouped = (band.groupIds ?? []).length > 0 && texts.every(el => (el.groupIds ?? []).some(g => band.groupIds.includes(g)));
      const rows = freeTexts.filter(el => !onBand(band, el) && (el.groupIds ?? []).some(g => (band.groupIds ?? []).includes(g))).length;
      cards.push({ n, name: name.trim(), kind: kind ? String(kind.text) : null, fields: rows, grouped, x: band.x, y: band.y, width: band.width });
    }
    cards.sort((a, b) => a.n.localeCompare(b.n));
    const cardKeys = new Set(cards.map(c => `${c.n} ${c.name}`));
    const byName = new Map();
    for (const c of cards) byName.set(c.name, [...(byName.get(c.name) ?? []), `${c.n} ${c.kind}`]);

    out[frame.name ?? frame.id] = {
      boxes: nodes.length,
      noSecondLine: nodes.filter(n => n.text.length < 2).map(n => n.text[0]),
      secondLines: nodes.filter(n => n.text.length >= 2).map(n => n.text[1]),
      numbered: [...numbered.keys()].sort(),
      cards: cards.map(c => `${c.n} ${c.name} ${c.kind}${c.fields > 0 ? ` (+${c.fields} rows)` : ''}`),
      numberWithoutCard: [...numbered.keys()].filter(key => !cardKeys.has(key)),
      cardWithoutArrow: cards.filter(c => ![...numbered.keys()].some(key => key.startsWith(c.n))).map(c => `${c.n} ${c.name}`),
      cardRows: new Set(cards.map(c => Math.round(c.y))).size,
      cardsNotGrouped: cards.filter(c => !c.grouped).map(c => c.n),
      sameNameKinds: Object.fromEntries([...byName].filter(([, list]) => list.length > 1)),
      asyncNoNumber: arrows.flatMap(text => text.filter(line => /^async\s*·\s*(?![①-⑳])\S/.test(line) && !/^async\s*·\s*(idempotent|at-least-once|exactly-once|ordered|retry)$/.test(line) && !/(GET|POST|PUT|PATCH|DELETE) \//.test(line))),
      fourLines: arrows.filter(text => text.length >= 4).map(text => text.join(' | ')),
      numberAlone: arrows.filter(text => text.some(line => /[①-⑳]$/.test(line))).map(text => text.join(' | '))
    };
  }
  return out;
}

for (const dir of process.argv.slice(2)) {
  for (const file of fs.readdirSync(dir).filter(name => /^scene-.*\.json$/.test(name)).sort()) {
    console.log(`## ${path.basename(dir)} ${file}`);
    console.log(JSON.stringify(judge(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'))), null, 2));
  }
}
