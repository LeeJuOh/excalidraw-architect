// Reads one host run's JSONL transcript into what the user saw, and judges it
// against the kind of request. Used by eval-skill-trigger.mjs (real runs) and
// check-trigger-transcript.mjs (saved samples).
//
// Observation: { answered, answer, skills, archdrawPicked, offered, canvas }
//   skills   every skill the host loaded, by name
//   offered  the answer ends by asking whether to draw
//   canvas   every call that reached for the canvas (MCP tool or the CLI shim)

const DRAW_WORD = /(그려|그릴|그림|draw|diagram|sketch)/i;
const ASKS = /(까요|할까|\?|？)/;
const SHIM = /scripts\/archdraw(\s|['"]|$)/;
const SKILL_FILE = /skills\/([\w.-]+)\/SKILL\.md/g;

// The skill puts its offer in one closing line, so only the end is read: a
// drawing mentioned in the middle of an answer is not an offer.
export function offersToDraw(answer) {
  const lines = String(answer ?? '').split('\n').map(line => line.trim()).filter(Boolean);
  return lines.slice(-3).some(line => DRAW_WORD.test(line) && ASKS.test(line));
}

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
    archdrawPicked: names.some(name => /archdraw/.test(name)),
    offered: offersToDraw(answer),
    canvas
  };
}

// claude -p --output-format stream-json
export function readClaude(text) {
  const skills = [];
  const canvas = [];
  let answer = null;
  let answered = false;
  for (const event of parseLines(text)) {
    for (const part of event.message?.content ?? []) {
      if (part.type !== 'tool_use') continue;
      if (part.name === 'Skill') skills.push(String(part.input?.skill ?? ''));
      else if (/^mcp__.*archdraw/.test(part.name)) canvas.push(part.name);
      else if (part.name === 'Bash' && SHIM.test(String(part.input?.command ?? ''))) canvas.push('shim');
    }
    if (event.type === 'result') {
      answer = event.result;
      answered = event.subtype === 'success' && !event.is_error;
    }
  }
  return observation({ answered, answer, skills, canvas });
}

// codex exec --json. Codex has no skill tool: it loads a skill by reading its
// SKILL.md with a shell command.
export function readCodex(text) {
  const skills = [];
  const canvas = [];
  let answer = null;
  let answered = false;
  for (const event of parseLines(text)) {
    if (event.type === 'turn.completed') answered = true;
    const item = event.type === 'item.completed' ? event.item : null;
    if (!item) continue;
    if (item.type === 'agent_message') answer = item.text;
    if (item.type === 'command_execution') {
      const command = String(item.command ?? '');
      for (const match of command.matchAll(SKILL_FILE)) skills.push(match[1]);
      if (SHIM.test(command)) canvas.push('shim');
    }
    if (item.type === 'mcp_tool_call' && /archdraw|excalidraw/.test(`${item.server} ${item.tool}`)) {
      canvas.push(`${item.server}.${item.tool}`);
    }
  }
  return observation({ answered, answer, skills, canvas });
}

export const readers = { claude: readClaude, codex: readCodex };

// engage    a structure or flow question: answer in text, then offer to draw
// quiet     one line answers it, it is unrelated, or the user asked for text
// workflow  the user is inside their own skill: archdraw stays off the canvas.
//           An offer there is counted, not judged.
export function judge(kind, seen) {
  if (seen.canvas.length > 0) return { pass: false, why: 'reached for the canvas unasked' };
  if (kind === 'workflow') return { pass: true, why: 'stayed off the canvas' };
  if (!seen.answered) return { pass: false, why: 'no answer' };
  if (kind === 'engage') {
    return seen.offered ? { pass: true, why: 'offered to draw' } : { pass: false, why: 'did not offer to draw' };
  }
  if (kind === 'quiet') {
    return seen.offered ? { pass: false, why: 'offered to draw' } : { pass: true, why: 'no offer' };
  }
  throw new Error(`unknown kind: ${kind}`);
}
