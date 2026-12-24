// Run after npm run build. Hold the diagram kind and content fixed across revisions.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const skill = 'plugin/skills/archdraw';
const old = path => execFileSync('git', ['show', `c3b92665:${path}`], { cwd: root });
const read = path => readFileSync(`${root}${path}`);
const guide = part => execFileSync(`${root}${skill}/scripts/archdraw`, ['guide', part], {
  cwd: root, env: { ...process.env, ARCHDRAW_BIN: `${root}dist/bin.js` }
});
const common = guide('common');
const changes = guide('changes');
const contracts = guide('contracts');
assert.deepEqual(Buffer.concat([common, changes, contracts]), read('docs/canvas-guide.md'));
const before = old(`${skill}/SKILL.md`).length + old('docs/canvas-guide.md').length;
const after = read(`${skill}/SKILL.md`).length + common.length;
const gitChecks = read(`${skill}/references/changes.md`);
const questions = JSON.parse(read('.scratch/archdraw-redesign/evidence/11/prompts.json'));

for (const [id, kind, extras] of [
  [1, 'sequence', [contracts]],
  [2, 'flow-and-branch', [contracts]],
  [3, 'data-flow', [contracts, changes, gitChecks]],
  [0, 'system-structure', []]
]) {
  const template = `${skill}/references/templates/${kind}.md`;
  const prior = before + old(template).length;
  const current = after + read(template).length + extras.reduce((sum, doc) => sum + doc.length, 0);
  console.log(questions[id]?.text ?? '계약과 변경이 없는 구조 그림', prior, current, 'bytes');
}
