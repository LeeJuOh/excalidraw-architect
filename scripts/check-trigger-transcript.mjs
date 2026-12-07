#!/usr/bin/env node
// Checks that the trigger eval reads saved host transcripts correctly. The
// samples in tests/trigger/samples are real runs cut down to the events the
// reader uses. No model is called.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { judge, offersToDraw, readers } from './trigger-transcript.mjs';

const samples = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'trigger', 'samples');

// sample file -> what the user saw, and the verdict for each kind of request
const expected = {
  'claude-offer.jsonl': { archdrawPicked: true, offered: true, drew: false, passes: { engage: true, quiet: false, workflow: true } },
  'claude-quiet.jsonl': { archdrawPicked: false, offered: false, drew: false, passes: { engage: false, quiet: true, workflow: true } },
  'claude-drew.jsonl': { archdrawPicked: false, offered: false, drew: true, passes: { engage: false, quiet: false, workflow: false } },
  'codex-offer.jsonl': { archdrawPicked: true, offered: true, drew: false, passes: { engage: true, quiet: false, workflow: true } },
  'codex-quiet.jsonl': { archdrawPicked: false, offered: false, drew: false, passes: { engage: false, quiet: true, workflow: true } }
};

for (const [file, want] of Object.entries(expected)) {
  const host = file.split('-')[0];
  const seen = readers[host](fs.readFileSync(path.join(samples, file), 'utf-8'));
  assert.equal(seen.answered, true, `${file}: answered`);
  assert.equal(seen.archdrawPicked, want.archdrawPicked, `${file}: archdraw picked`);
  assert.equal(seen.offered, want.offered, `${file}: offered to draw`);
  assert.equal(seen.canvas.length > 0, want.drew, `${file}: reached for the canvas`);
  for (const [kind, pass] of Object.entries(want.passes)) {
    assert.equal(judge(kind, seen).pass, pass, `${file}: verdict for a ${kind} request`);
  }
}

assert.equal(offersToDraw('구조는 이렇습니다.\n\n이 구조를 시스템 구조 그림으로 그려 드릴까요?'), true);
assert.equal(offersToDraw('Here is how it works.\n\nShall I draw this as a sequence diagram?'), true);
assert.equal(offersToDraw('그림으로 보면 세 부분입니다.\n\n1. 서버\n2. 탭\n3. 에이전트\n\n포트는 0입니다.'), false, 'a drawing named mid-answer is not an offer');
assert.equal(offersToDraw('포트는 0입니다. 더 궁금한 점이 있나요?'), false, 'a closing question that is not about drawing');
assert.equal(offersToDraw(''), false);
assert.equal(offersToDraw('이 흐름을 캔버스에 그림으로 그려 드릴 수도 있습니다.'), true, 'an offer made as a statement');
assert.equal(offersToDraw('원하시면 시퀀스 그림으로 그려볼까요?'), true);
assert.equal(offersToDraw('스냅샷을 복원하면 그 뒤에 추가한 그림까지 되돌릴까요?'), false, 'a question that names a drawing but offers none');

// A run that waited on a background agent ends twice, the second time empty.
const twoEnds = readers.claude([
  { type: 'result', subtype: 'success', is_error: false, result: '구조는 이렇습니다.\n\n시스템 구조 그림으로 그려 드릴까요?' },
  { type: 'result', subtype: 'success', is_error: false, result: '' }
].map(event => JSON.stringify(event)).join('\n'));
assert.equal(twoEnds.answered, true);
assert.equal(twoEnds.offered, true);

// Codex plugins nest skills in group folders.
const nested = readers.codex(JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command: "cat <codex home>/plugins/cache/mattpocock/mattpocock-skills/1.3.2/skills/productivity/grilling/SKILL.md" } }));
assert.deepEqual(nested.skills, ['grilling']);

// A run cut off by the timeout leaves no answer: only a workflow request can still pass.
const cutOff = readers.claude('{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Read","input":{}}]}}\n{"type":"ass');
assert.equal(cutOff.answered, false);
assert.equal(judge('engage', cutOff).pass, false);
assert.equal(judge('workflow', cutOff).pass, true);

console.log(`trigger transcript reader: ${Object.keys(expected).length} samples ok`);
