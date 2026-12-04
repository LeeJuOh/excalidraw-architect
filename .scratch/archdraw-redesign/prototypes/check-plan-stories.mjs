// Checks that plan.md's "덮는 스토리" lines cover every user story in spec.md.
import { readFileSync } from 'node:fs';
const [planPath, specPath] = process.argv.slice(2);
const plan = readFileSync(planPath, 'utf8');
const spec = readFileSync(specPath, 'utf8');
const storyIds = [...spec.matchAll(/^(\d+)\. 개발자로서/gm)].map(m => Number(m[1]));
const covered = new Map();
let pr = null;
for (const line of plan.split('\n')) {
  const h = /^## (\d\d)\./.exec(line);
  if (h) pr = h[1];
  const c = /^- 덮는 스토리: (.+)$/.exec(line);
  if (!c) continue;
  for (const [, a, b] of c[1].matchAll(/(\d+)(?:~(\d+))?/g)) {
    for (let n = Number(a); n <= Number(b ?? a); n++) covered.set(n, [...(covered.get(n) ?? []), pr]);
  }
}
const missing = storyIds.filter(n => !covered.has(n));
const unknown = [...covered.keys()].filter(n => !storyIds.includes(n));
console.log(`spec stories: ${storyIds.length}, covered: ${storyIds.length - missing.length}`);
console.log(`missing: ${missing.join(', ') || 'none'}; not in spec: ${unknown.join(', ') || 'none'}`);
process.exit(missing.length || unknown.length ? 1 : 0);
