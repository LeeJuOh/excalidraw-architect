#!/usr/bin/env node
// Checks that the trigger eval reads saved host transcripts correctly. The
// samples in tests/trigger/samples are real runs cut down to the events the
// reader uses. No model is called.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isArchdraw, judge, offersToDraw, readers } from './trigger-transcript.mjs';

const samples = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'tests', 'trigger', 'samples');

// sample file -> what the user saw, and the verdict for each kind of request
const expected = {
  'claude-offer.jsonl': { archdrawPicked: true, offered: true, drew: false, passes: { engage: true, quiet: false } },
  'claude-quiet.jsonl': { archdrawPicked: false, offered: false, drew: false, passes: { engage: false, quiet: true } },
  'claude-drew.jsonl': { archdrawPicked: false, offered: false, drew: true, passes: { engage: false, quiet: false } },
  'codex-offer.jsonl': { archdrawPicked: true, offered: true, drew: false, passes: { engage: true, quiet: false } },
  'codex-quiet.jsonl': { archdrawPicked: false, offered: false, drew: false, passes: { engage: false, quiet: true } }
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

for (const offer of [
  '원하시면 이 구조를 시스템 구조 그림으로 그려 드리겠습니다.',
  '필요하시면 시퀀스 그림으로 그려 드릴게요.',
  'Let me know if you want me to draw this as a sequence diagram.',
  '이 흐름을 시퀀스 다이어그램으로 만들어 드릴까요?',
  '이 구조를 도식화해 드릴까요?'
]) assert.equal(offersToDraw(offer), true, offer);
for (const noOffer of [
  'MCP 프로세스는 `ws://127.0.0.1:<port>?role=agent`로 연결되어 그림 서버를 유지합니다.',
  '그림은 빼고 글로만 설명했습니다. 다른 파일도 확인해 볼까요?',
  '다음으로 어느 부분을 먼저 그릴할까요?',
  '되돌릴까요? [복원 처리](src/excalidraw-architect/server.ts:1255)',
  '저장 상태: "결제가 끝나면 원장까지 어떻게 이어지나?" 그림은 저장 안 됨, 스냅샷 없음.'
]) assert.equal(offersToDraw(noOffer), false, noOffer);

// A run that waited on a background agent ends twice, the second time empty.
const twoEnds = readers.claude([
  { type: 'result', subtype: 'success', is_error: false, result: '구조는 이렇습니다.\n\n시스템 구조 그림으로 그려 드릴까요?' },
  { type: 'result', subtype: 'success', is_error: false, result: '' }
].map(event => JSON.stringify(event)).join('\n'));
assert.equal(twoEnds.answered, true);
assert.equal(twoEnds.offered, true);

// Codex plugins nest skills in group folders.
const nested = readers.codex(JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command: "cat /home/user/.codex/plugins/cache/mattpocock/mattpocock-skills/1.3.2/skills/productivity/grilling/SKILL.md" } }));
assert.deepEqual(nested.skills, ['grilling']);

assert.deepEqual(readers.codex(JSON.stringify({ type: 'item.completed', item: { type: 'command_execution', command: 'grep -n sync plugin/skills/archdraw/SKILL.md' } })).skills, [], 'the repo\'s own SKILL.md read as code');

// A skill the user names with a slash command leaves no tool call.
assert.deepEqual(readers.claude('', '/pstack:how 캔버스 동기화가 어떻게 동작해?').skills, ['pstack:how']);

assert.equal(isArchdraw('excalidraw-architect:archdraw'), true);
assert.equal(isArchdraw('archdraw'), true);
assert.equal(isArchdraw('archdraw-report'), false, 'a neighbour skill');

// The CLI reaches the canvas when it is given a command, not when its file is read.
const bash = command => readers.claude(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command } }] } }));
assert.equal(bash('cat plugin/skills/archdraw/scripts/archdraw').canvas.length, 0);
assert.equal(bash('ARCHDRAW_BIN= plugin/skills/archdraw/scripts/archdraw session list').canvas.length, 1);
assert.equal(bash('cd plugin/skills/archdraw/scripts && ./archdraw session start --project /repo').canvas.length, 1);
assert.equal(bash('node dist/bin.js session start --project /repo').canvas.length, 1);
assert.equal(bash('npx -y excalidraw-architect session start --project /repo').canvas.length, 1);

// A Codex call that a timeout cut off never completes: it is read when it starts.
const started = item => readers.codex(JSON.stringify({ type: 'item.started', item }));
assert.equal(started({ type: 'mcp_tool_call', server: 'archdraw', tool: 'session_start' }).canvas.length, 1);
assert.equal(started({ type: 'command_execution', command: 'plugin/skills/archdraw/scripts/archdraw session start' }).canvas.length, 1);

// No answer fails every kind.
const cutOff = readers.claude('{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Read","input":{}}]}}\n{"type":"ass');
assert.equal(cutOff.answered, false);
assert.equal(judge('engage', cutOff).pass, false);
assert.equal(judge('quiet', cutOff).pass, false);
assert.equal(judge('quiet', readers.codex('{"type":"turn.failed"}')).pass, false);
assert.throws(() => judge('workflow', cutOff), /unknown kind/);

// A quiet conversation tests "do not offer again": the first turn must have offered.
const quietTurn = { answered: true, offered: false, canvas: [] };
assert.equal(judge('quiet', { ...quietTurn, offeredByTurn: [true, false] }).pass, true);
assert.equal(judge('quiet', { ...quietTurn, offeredByTurn: [false, false] }).pass, false, 'nothing was offered, so nothing was repeated');
assert.equal(judge('engage', { ...quietTurn, offered: true, offeredByTurn: [false, true] }).pass, true, 'a re-ask gets the offer whatever turn 1 did');

console.log(`trigger transcript reader: ${Object.keys(expected).length} samples ok`);
