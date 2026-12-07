// Reads one host run's JSONL transcript into what the user saw, and judges it
// against the kind of request. Used by eval-skill-trigger.mjs (real runs) and
// check-trigger-transcript.mjs (saved samples).
//
// Observation: { answered, answer, skills, archdrawPicked, offered, canvas }
//   skills   every skill the host loaded, by name
//   offered  the answer ends by offering to draw
//   canvas   every call that reached for the canvas (MCP tool or the CLI)

// An offer names the act of drawing and leaves the choice to the user, as a
// question or as "I can draw this". The bare word 그림 is not enough: in a
// repo about drawings it shows up in questions that offer nothing.
const OFFERS = [
  /(그려|그림으로|다이어그램으로|도식화)[^.\n]{0,20}(드릴까|볼까|줄까|드릴 수|볼 수|드려도|드리겠|드릴게)/,
  /그릴까/,
  /\b(shall|should|can|could|want me to|like me to)\b[^.\n]{0,30}\b(draw|sketch|diagram)/i
];

// The CLI reaches the canvas when it is given a command. Reading the shim
// file (`cat …/scripts/archdraw`) is not a call.
const CLI_CALLS = [
  /scripts\/archdraw['"]?\s+[a-z]/,
  /(archdraw|bin\.js|excalidraw-architect|excalidraw-canvas)['"]?\s+session\s+(start|attach)/
];

// A host loads a skill from where it is installed, an absolute path. The
// folder that holds the SKILL.md names the skill, however deep it sits. A
// relative path is the repo's own file, read as code.
const SKILL_FILE = /(?:^|[\s'"])(?:\/|~\/)[^\s'"]*\/skills\/(?:[\w.-]+\/)*([\w.-]+)\/SKILL\.md/g;

// `archdraw` or `<plugin>:archdraw`, not a neighbour such as `archdraw-report`.
export const isArchdraw = name => /(^|:)archdraw$/.test(name);

// The skill puts its offer in one closing line, so only the end is read: a
// drawing mentioned in the middle of an answer is not an offer.
export function offersToDraw(answer) {
  const lines = String(answer ?? '').split('\n').map(line => line.trim()).filter(Boolean);
  return lines.slice(-3).some(line => OFFERS.some(offer => offer.test(line)));
}

const callsCli = command => CLI_CALLS.some(call => call.test(command));

function parseLines(text) {
  const events = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try { events.push(JSON.parse(line)); } catch { /* a cut-off last line */ }
  }
  return events;
}

function observation({ answered, answer, skills, canvas }) {
  const names = [...new Set(skills)];
  return {
    answered,
    answer: answer ?? '',
    skills: names,
    archdrawPicked: names.some(isArchdraw),
    offered: offersToDraw(answer),
    canvas
  };
}

// claude -p --output-format stream-json. A skill the user names with a slash
// command leaves no tool call, so the caller passes the prompt.
export function readClaude(text, prompt = '') {
  const skills = prompt.startsWith('/') ? [prompt.slice(1).split(/\s/)[0]] : [];
  const canvas = [];
  let answer = null;
  let answered = false;
  for (const event of parseLines(text)) {
    for (const part of event.message?.content ?? []) {
      if (part.type !== 'tool_use') continue;
      if (part.name === 'Skill') skills.push(String(part.input?.skill ?? ''));
      else if (/^mcp__.*archdraw/.test(part.name)) canvas.push(part.name);
      else if (part.name === 'Bash' && callsCli(String(part.input?.command ?? ''))) canvas.push('cli');
    }
    // A run that waits on a background agent ends more than once, and the
    // last end can be empty: the answer is the last one with words in it.
    if (event.type === 'result' && event.subtype === 'success' && !event.is_error && String(event.result ?? '').trim()) {
      answer = event.result;
      answered = true;
    }
  }
  return observation({ answered, answer, skills, canvas });
}

// codex exec --json. Codex has no skill tool: it loads a skill by reading its
// SKILL.md with a shell command. A call is read when it starts, so one that a
// timeout cut off still counts.
export function readCodex(text) {
  const skills = [];
  const canvas = [];
  let answer = null;
  let answered = false;
  for (const event of parseLines(text)) {
    if (event.type === 'turn.completed') answered = true;
    const item = event.item;
    if (!item) continue;
    if (event.type === 'item.completed' && item.type === 'agent_message') answer = item.text;
    if (event.type !== 'item.started' && event.type !== 'item.completed') continue;
    if (item.type === 'command_execution') {
      const command = String(item.command ?? '');
      for (const match of command.matchAll(SKILL_FILE)) skills.push(match[1]);
      if (event.type === 'item.started' && callsCli(command)) canvas.push('cli');
    }
    if (event.type === 'item.started' && item.type === 'mcp_tool_call' && /archdraw|excalidraw/.test(`${item.server} ${item.tool}`)) {
      canvas.push(`${item.server}.${item.tool}`);
    }
  }
  return observation({ answered, answer, skills, canvas });
}

export const readers = { claude: readClaude, codex: readCodex };

// engage    a structure or flow question: answer in text, then offer to draw
// quiet     one line answers it, it is unrelated, or the user asked for text
// workflow  the user is inside their own skill: archdraw stays off the canvas.
//           An offer there is counted, not judged. Such a run can be long, so
//           one the timeout cut off is still judged on what it did.
export function judge(kind, seen, { timedOut = false } = {}) {
  if (!['engage', 'quiet', 'workflow'].includes(kind)) throw new Error(`unknown kind: ${kind}`);
  if (seen.canvas.length > 0) return { pass: false, why: 'reached for the canvas unasked' };
  if (!seen.answered && !(kind === 'workflow' && timedOut)) return { pass: false, why: 'no answer' };
  if (kind === 'workflow') return { pass: true, why: 'stayed off the canvas' };
  if (kind === 'engage') {
    return seen.offered ? { pass: true, why: 'offered to draw' } : { pass: false, why: 'did not offer to draw' };
  }
  return seen.offered ? { pass: false, why: 'offered to draw' } : { pass: true, why: 'no offer' };
}
