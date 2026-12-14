import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findLayoutProblems } from '../../../../dist/core/layout-check.js';

const args = process.argv.slice(2);
const split = args[0] === '--split';
const dirs = split ? args.slice(1) : args;
assert.ok(dirs.length, 'Pass the output directories of real-check.mjs');
for (const dir of dirs) {
  const read = file => JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const run = read('summary.json');
  const template = ['structure', 'orders'].includes(run.promptId) ? 'system-structure' : 'sequence';
  const documents = run.guidance.documents.map(d => d.name);
  console.log(dir, run.init.model, documents);
  assert.equal(run.exit, 0);
  for (const name of ['SKILL.md', 'canvas-guide.md', `references/templates/${template}.md`]) {
    assert.ok(documents.includes(name), `Missing guidance: ${name}`);
  }
  const files = readdirSync(dir);
  const scenes = files.filter(file => /^scene-.*\.json$/.test(file));
  assert.ok(scenes.length, 'No scene saved');
  const secondLines = [];
  for (const scene of scenes) {
    const els = read(scene).filter(el => !el.isDeleted);
    const frames = els.filter(el => el.type === 'frame');
    assert.ok(frames.length, 'No drawing saved');
    const problems = findLayoutProblems(els);
    if (problems.length) process.exitCode = 1;
    console.log(scene, 'layout', problems);
    for (const frame of frames) {
      assert.ok(files.includes(scene.replace('scene-', 'frame-').replace('.json', `-${frame.id}.png`)));
      console.log(frame.name);
      const own = els.filter(el => el.frameId === frame.id && !el.id.includes('~legend'));
      const labels = new Map(own.filter(el => el.containerId).map(el => [el.containerId, el.text]));
      const label = el => labels.get(el.id) ?? el.label?.text ?? el.text ?? '';
      const text = el => label(el).replaceAll('\n', ' / ');
      for (const el of own) {
        if (el.type === 'rectangle') secondLines.push(label(el).split('\n')[1] ?? '');
        if (el.type === 'arrow') {
          const from = el.startBinding?.elementId ?? el.start?.id ?? el.x;
          const to = el.endBinding?.elementId ?? el.end?.id ?? (el.x + el.points.at(-1)[0]);
          console.log(' ', from, '→', to, text(el));
        } else if (el.type === 'rectangle' || el.type === 'ellipse' || (el.type === 'text' && !el.containerId && /redis/i.test(el.text))) {
          console.log(' ', el.id, [el.x, el.y, el.width, el.height], text(el));
        }
      }
    }
  }
  if (split) {
    const names = {
      structure: ['order-cache', 'receipt-jobs'],
      orders: ['orders-cache', 'notice-queue']
    }[run.promptId];
    assert.ok(names, '--split expects a structure or orders run');
    const boxes = names.map(name => {
      const index = secondLines.findIndex(line => line.includes(name));
      assert.ok(index >= 0, `Missing resource name on line 2: ${name}`);
      return index;
    });
    assert.notEqual(boxes[0], boxes[1], 'Separate Redis services share a box');
  }
}
