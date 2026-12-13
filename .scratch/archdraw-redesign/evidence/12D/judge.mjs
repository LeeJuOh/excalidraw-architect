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
//   asyncNoNumber       contracts of an async arrow with no number, on the `async` line or the line after it (HTTP paths left out)
//   fourLines           arrow labels of four lines or more
//   numberAlone         arrow labels where the tab broke a line that has a contract number, so the number lost its name or part of it

import fs from 'node:fs';
import path from 'node:path';

const NUMBER = /^([①-⑳])\s*(.+)$/;
const lines = el => String(el.label?.text ?? el.text ?? '').split('\n').map(line => line.trim()).filter(Boolean);
const isLegend = el => String(el.id).includes('~legend') || el.customData?.archdraw?.legendOf;
const BADGES = new Set(['NEW', 'CHANGED', 'REMOVED', 'AGENT', 'RISK', 'DEFECT']);

function judge(elements) {
  const out = {};
  const frames = elements.filter(el => el.type === 'frame' && !el.isDeleted);
  // The tab stores a label as a text bound to its element; the server stores it on the element.
  const bound = new Map(elements.filter(el => el.type === 'text' && el.containerId && !el.isDeleted).map(el => [el.containerId, el]));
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
    const arrowEls = own.filter(el => el.type === 'arrow');
    // Numbers are read from what the agent wrote, so a name the tab broke is still whole here.
    const writtenLines = el => (bound.get(el.id)?.originalText ? String(bound.get(el.id).originalText).split('\n').map(line => line.trim()).filter(Boolean) : labelLines(el));
    const arrows = arrowEls.map(el => labelLines(el)).filter(text => text.length > 0);
    // What the agent wrote, where the tab kept it: a line it wrote with a
    // number must still be one whole line.
    const broken = arrowEls.filter(el => {
      const tab = bound.get(el.id);
      if (!tab?.originalText) return false;
      const shown = lines(tab);
      return String(tab.originalText).split('\n').map(line => line.trim()).some(line => /[①-⑳]/.test(line) && !shown.includes(line));
    }).map(el => labelLines(el).join(' | '));
    const HTTP = /(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \//;
    const names = line => /^[①-⑳]/.test(line) || HTTP.test(line);
    const mark = line => /^(unknown|no test):/.test(line);
    const unnumbered = arrowEls.map(writtenLines).flatMap(text => text.flatMap((line, i) => {
      const same = line.match(/^async(?:\s*·\s*(.+))?$/);
      if (!same) return [];
      const next = text[i + 1];
      // `async · ② name` or `async · POST /x`: the contract is on this line.
      if (same[1] && names(same[1])) return [];
      // `async` or `async · word` with the contract on the next line: the word is a delivery property.
      if (next && names(next)) return [];
      // Otherwise a contract stands here with no number: after `async ·`, or on the next line.
      if (same[1] && (!next || mark(next))) return [line];
      return next && !mark(next) ? [`${line} | ${next}`] : [];
    }));

    const numbered = new Map();
    for (const text of arrowEls.map(writtenLines)) for (const line of text) {
      // The sequence form puts the number after `async · `, and two contracts can share a line.
      for (const part of line.split(/\s*·\s*/)) {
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
      // The kind is the last text on the band: a type summary may stand between it and the name.
      const kind = texts.filter(el => el !== head).at(-1);
      const grouped = (band.groupIds ?? []).length > 0 && texts.every(el => (el.groupIds ?? []).some(g => band.groupIds.includes(g)));
      const rows = freeTexts.filter(el => !onBand(band, el) && (el.groupIds ?? []).some(g => (band.groupIds ?? []).includes(g))).length;
      cards.push({ n, name: name.trim(), kind: kind ? String(kind.text) : null, fields: rows, grouped, x: band.x, y: band.y, width: band.width });
    }
    cards.sort((a, b) => a.n.localeCompare(b.n));
    // A card with fields may add a short type summary after the name, so the
    // arrow's name has to open the card's head, whole.
    const sameContract = (key, c) => { const head = `${c.n} ${c.name}`; return head === key || head.startsWith(`${key} `); };
    const byName = new Map();
    for (const c of cards) byName.set(c.name, [...(byName.get(c.name) ?? []), `${c.n} ${c.kind}`]);

    out[frame.name ?? frame.id] = {
      boxes: nodes.length,
      noSecondLine: nodes.filter(n => n.text.length < 2).map(n => n.text[0]),
      secondLines: nodes.filter(n => n.text.length >= 2).map(n => n.text[1]),
      numbered: [...numbered.keys()].sort(),
      cards: cards.map(c => `${c.n} ${c.name} ${c.kind}${c.fields > 0 ? ` (+${c.fields} rows)` : ''}`),
      numberWithoutCard: [...numbered.keys()].filter(key => !cards.some(c => sameContract(key, c))),
      cardWithoutArrow: cards.filter(c => ![...numbered.keys()].some(key => sameContract(key, c))).map(c => `${c.n} ${c.name}`),
      cardRows: new Set(cards.map(c => Math.round(c.y))).size,
      cardsNotGrouped: cards.filter(c => !c.grouped).map(c => c.n),
      sameNameKinds: Object.fromEntries([...byName].filter(([, list]) => list.length > 1)),
      asyncNoNumber: unnumbered,
      fourLines: arrows.filter(text => text.length >= 4).map(text => text.join(' | ')),
      numberAlone: [...new Set([...broken, ...arrows.filter(text => text.some(line => /[①-⑳]$/.test(line))).map(text => text.join(' | '))])]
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
