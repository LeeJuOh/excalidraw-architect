#!/usr/bin/env node
// The archdraw skill is a document, so its acceptance conditions are document
// conditions. This script holds the ones that can drift silently:
//
//   - SKILL.md stays under its line budget (spec 7-4)
//   - the text an agent reads for one drawing stays under its byte budget, and
//     so does canvas-ops.md, where text cut from it could hide
//   - the host may pick the skill by itself: the entry point does not turn
//     model invocation off and openai.yaml allows implicit invocation
//     (redesign spec, Testing Decisions 2)
//   - SKILL.md lists the twelve diagram kinds, each with its own template that
//     has the five sections in order, the must-draw section among them
//     (redesign spec, Testing Decisions 2)
//   - SKILL.md links the two documents for comparing alternatives and for the
//     feedback round trip, and says when to read each (redesign spec,
//     Implementation Decisions)
//   - the skill never copies the canvas spec: no hex colors, no px, no
//     dimensions — it points at the resource guide://canvas (ADR-0006)
//   - the skill never copies the fixed canvas label strings (ADR-0006)
//   - the replaced upstream skill and its install command stay gone (spec 7-4)
//   - the canvas session steps are there and the upstream single-server
//     hints stay gone (issue 04)

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const skillDir = join(repoRoot, 'plugin', 'skills', 'archdraw');
const read = (...parts) => fs.readFileSync(join(skillDir, ...parts), 'utf-8');

const SKILL_MAX_LINES = 500;
// One drawing costs the agent SKILL.md, the canvas guide and one template. That
// text once grew back past its size before the redesign, one fix at a time. To
// add a rule, take one out or move it into code.
const DRAWING_MAX_BYTES = 24_000;
const OPS_MAX_BYTES = 18_000;
// The redesign spec fixes twelve diagram kinds. The count lives here once; the
// prose in the skill is checked against it rather than repeating it.
const TEMPLATE_COUNT = 12;
const TEMPLATE_COUNT_IN_WORDS = 'twelve';
// Every template has these sections, in this order. The agent reads only the
// template of the kind it picked, so a missing section is a missing rule.
const TEMPLATE_SECTIONS = [
  '## Question it answers',
  '## Must draw',
  '## Notation only this kind uses',
  '## Limits',
  '## Example drawing'
];

const skill = read('SKILL.md');
const openaiYaml = read('agents', 'openai.yaml');
const ops = read('references', 'canvas-ops.md');
const saving = read('references', 'saving.md');

const templatesDir = join(skillDir, 'references', 'templates');
const templateFiles = fs.existsSync(templatesDir)
  ? fs.readdirSync(templatesDir).filter((file) => file.endsWith('.md'))
  : [];

// Every file under references/, at any depth: the server hands each of them to
// the agent as a guide:// resource.
const referenceFiles = fs
  .readdirSync(join(skillDir, 'references'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(skillDir.length + 1).split('\\').join('/'))
  .sort();

// The files the agent reads while drawing, by the name a failure should print.
const FILES = {
  'SKILL.md': skill,
  ...Object.fromEntries(referenceFiles.map((file) => [file, read(file)]))
};
// The two the agent draws from, so they must point at the drawing spec.
const DRAWING_FILES = ['SKILL.md', 'references/canvas-ops.md'];

// --- SKILL.md size and invocation contract -------------------------------

// Counted the way `wc -l` counts, so the number printed here matches the one
// anyone checking by hand will see.
const skillLines = skill.split('\n').length - (skill.endsWith('\n') ? 1 : 0);
assert.ok(
  skillLines <= SKILL_MAX_LINES,
  `SKILL.md is ${skillLines} lines, over the ${SKILL_MAX_LINES}-line budget`
);

const bytes = (text) => Buffer.byteLength(text, 'utf-8');
const canvasGuide = fs.readFileSync(join(repoRoot, 'docs', 'canvas-guide.md'), 'utf-8');
const [largestTemplate, largestTemplateBytes] = templateFiles
  .map((file) => [file, bytes(read('references', 'templates', file))])
  .sort((a, b) => b[1] - a[1])[0] ?? ['none', 0];
const drawingBytes = bytes(skill) + bytes(canvasGuide) + largestTemplateBytes;
assert.ok(
  drawingBytes <= DRAWING_MAX_BYTES,
  `one drawing reads ${drawingBytes} bytes (SKILL.md ${bytes(skill)}, canvas-guide.md ${bytes(canvasGuide)}, ` +
    `${largestTemplate} ${largestTemplateBytes}), over the ${DRAWING_MAX_BYTES}-byte budget`
);
assert.ok(
  bytes(ops) <= OPS_MAX_BYTES,
  `canvas-ops.md is ${bytes(ops)} bytes, over the ${OPS_MAX_BYTES}-byte budget`
);

// The skill steps in when the work turns on structure or flow, without being
// named. Turning model invocation off, on either host, stops exactly that.
const frontmatter = skill.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '';
assert.doesNotMatch(
  frontmatter,
  /^disable-model-invocation\s*:/m,
  'SKILL.md sets disable-model-invocation — the entry point must let the host pick it by itself'
);
// The host picks the skill by its description, and the server reads it for the
// MCP prompt from this one line.
assert.match(frontmatter, /^description: \S/m, 'SKILL.md has no description on one line');
assert.match(
  openaiYaml,
  /^\s*allow_implicit_invocation:\s*true\s*$/m,
  'agents/openai.yaml does not allow implicit invocation — Codex would only run the skill when the user names it'
);
assert.match(
  skill,
  /allowed-tools: Bash\(\$\{CLAUDE_SKILL_DIR\}\/scripts\/archdraw \*\)/,
  'SKILL.md keeps the shim allow-list from the plugin skeleton'
);
assert.match(
  skill,
  /batch_create_elements/,
  'SKILL.md tells the agent to look for the MCP tools first'
);
assert.match(
  skill,
  /scripts\/archdraw|canvas-ops\.md/,
  'SKILL.md points at the CLI fallback'
);

// --- The canvas spec lives in one place ----------------------------------

// Shapes of value that belong to docs/canvas-guide.md and must not be copied.
const COPIED_SPEC_PATTERNS = [
  [/#[0-9a-fA-F]{6}\b/, 'a hex color'],
  [/\b\d+\s?px\b/i, 'a px measurement'],
  [/\b\d+\s?x\s?\d+\b/i, 'a pixel dimension'],
  [/"(?:width|height|fontSize)":\s*\d+/, 'a hard-coded size']
];

for (const [name, text] of Object.entries(FILES)) {
  for (const [pattern, what] of COPIED_SPEC_PATTERNS) {
    const hit = text.match(pattern);
    assert.ok(!hit, `${name} carries ${what} (${hit?.[0]}) — that belongs in guide://canvas`);
  }
}

for (const name of DRAWING_FILES) {
  const text = FILES[name];
  assert.match(
    text,
    /guide:\/\/canvas/,
    `${name} does not point at the guide://canvas resource`
  );
  // A skill-only install has no MCP server to read that resource from; the
  // CLI command is its way to the same text (issue 09).
  assert.match(
    text,
    /scripts\/archdraw guide\b/,
    `${name} does not name the CLI \`guide\` command for installs without the MCP server`
  );
}

// The canvas spec's fixed strings distinctive enough to grep for: its marks for
// what the agent could not confirm, made up or found untested, and two of its
// change marks. `NEW` and `async` are ordinary words, so they are read for,
// not checked here.
const FIXED_LABELS = ['unknown:', 'no test:', 'example:', 'CHANGED', 'REMOVED'];
for (const [name, text] of Object.entries(FILES)) {
  for (const label of FIXED_LABELS) {
    assert.ok(
      !text.includes(label),
      `${name} quotes the fixed label "${label}" — point at guide://canvas instead`
    );
  }
}

// --- The diagram kinds and their templates -------------------------------

// A row of SKILL.md's kind table: `| [Name](references/templates/file.md) | Question? |`
const kinds = [...skill.matchAll(/^\| \[(.+?)\]\(references\/templates\/(.+?\.md)\) \| (.+?) \|$/gm)].map(
  ([, name, file, question]) => ({ name, file, question })
);
assert.equal(
  kinds.length,
  TEMPLATE_COUNT,
  `SKILL.md lists ${kinds.length} diagram kinds, expected ${TEMPLATE_COUNT}`
);
assert.equal(new Set(kinds.map((k) => k.name)).size, kinds.length, 'diagram kind names are unique');
assert.deepEqual(
  [...templateFiles].sort(),
  kinds.map((k) => k.file).sort(),
  'references/templates/ holds exactly one template per diagram kind in SKILL.md'
);
assert.match(
  skill,
  new RegExp(`\\b${TEMPLATE_COUNT_IN_WORDS}\\b`, 'i'),
  `SKILL.md no longer says how many diagram kinds there are (${TEMPLATE_COUNT_IN_WORDS})`
);

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

// Every template carries the five sections in order, each once. The must-draw
// section holds at least one item, and SKILL.md repeats the template's
// question word for word, so picking a kind and drawing it read the same words.
for (const { name, file, question } of kinds) {
  const doc = FILES[`references/templates/${file}`];
  assert.match(doc, new RegExp(`^# ${name}$`, 'm'), `templates/${file} is not titled "${name}"`);
  const headings = doc.split('\n').filter((line) => line.startsWith('## '));
  assert.deepEqual(headings, TEMPLATE_SECTIONS, `templates/${file} does not have the five sections in order`);
  const section = (heading) => {
    const from = doc.indexOf(`${heading}\n`) + heading.length + 1;
    const next = doc.indexOf('\n## ', from);
    return doc.slice(from, next === -1 ? undefined : next).trim();
  };
  for (const heading of TEMPLATE_SECTIONS) {
    assert.ok(section(heading), `templates/${file} has nothing under "${heading}"`);
  }
  assert.match(section('## Must draw'), /^- \S/m, `templates/${file} has nothing under "## Must draw"`);
  assert.equal(question, oneLine(section('## Question it answers')), `the question for "${name}" in SKILL.md differs from templates/${file}`);
}

// --- Links ------------------------------------------------------------------

// A path to a skill document, as a Markdown link or in backticks, opens from
// the file that names it: the agent resolves it against that file's own
// guide:// name. A guide://references/ name is a file of the skill.
for (const [name, text] of Object.entries(FILES)) {
  const targets = [
    ...[...text.matchAll(/\]\(([^)\s#]+\.md)(?:#[^)]*)?\)/g)].map((m) => m[1]),
    // In backticks only a path with a folder in it: a bare file name is a mention.
    ...[...text.matchAll(/`((?:guide:\/\/references\/)?[\w.-]*\/[\w./-]+\.md)`/g)].map((m) => m[1])
  ];
  for (const target of targets) {
    const file = target.startsWith('guide://')
      ? join(skillDir, target.slice('guide://'.length))
      : join(skillDir, dirname(name), target);
    assert.ok(fs.existsSync(file), `${name} points at ${target}, which does not open from there`);
  }
}

// --- Documents read only when their situation comes up --------------------

// The agent opens these only when SKILL.md's reading order says so, so each
// needs a line there that links it and says when (redesign spec,
// Implementation Decisions: one document each for comparing alternatives and
// for the feedback round trip, read when that comes up).
const SITUATION_DOCS = ['references/alternatives.md', 'references/feedback.md'];
const readingOrder = skill.match(/^## 3\. Read in this order\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1];
assert.ok(readingOrder, 'SKILL.md has no "## 3. Read in this order" section');
// One entry per numbered item, up to the first blank line. Line breaks inside
// an item are free; only the words count.
const readingOrderItems = readingOrder
  .split(/\n(?=\d+\. )/)
  .map((item) => item.split(/\n\s*\n/)[0].replace(/\s+/g, ' ').trim());
// What a numbered item says after its link to the given document.
const afterLink = (doc) =>
  readingOrderItems
    .filter((item) => /^\d+\. /.test(item))
    .map((item) => item.replace(/^\d+\. /, ''))
    .find((item) => item.startsWith(`[${doc}](${doc})`))
    ?.slice(`[${doc}](${doc})`.length);
for (const doc of SITUATION_DOCS) {
  assert.match(FILES[doc] ?? '', /^# \S.*\n[\s\S]*\S/, `${doc} is missing or has nothing under its title`);
  assert.match(
    afterLink(doc) ?? '',
    /^ when \p{L}/u,
    `SKILL.md's reading order does not link ${doc} and say when to read it`
  );
}

// --- Saving ---------------------------------------------------------------

assert.match(skill, /references\/saving\.md/, 'SKILL.md does not point at references/saving.md');
assert.match(skill, /\*\*The save-state line\.\*\*/, 'the save-state line paragraph left SKILL.md');

// --- Canvas sessions (issue 04) -------------------------------------------

// The agent always names the project and the session; nothing is guessed from
// a working directory or a fixed port (ADR-0003).
assert.match(skill, /session_start/, 'SKILL.md does not open a canvas session with session_start');
assert.match(skill, /projectPath/, 'SKILL.md does not pass projectPath to session_start');
assert.match(ops, /session start --project/, 'canvas-ops.md does not run `session start --project`');
assert.match(ops, /--session <key>/, 'canvas-ops.md does not carry `--session <key>`');

const UPSTREAM_SERVER_HINTS = [
  [/127\.0\.0\.1:3000|\b3000\b/, 'the fixed upstream port 3000'],
  [/EXPRESS_SERVER_URL/, 'EXPRESS_SERVER_URL'],
  [/EXCALIDRAW_NO_AUTOSTART/, 'EXCALIDRAW_NO_AUTOSTART'],
  [/from this skill's folder/, "\"from this skill's folder\""],
  [/`session attach`/, 'a CLI `session attach` command']
];
for (const name of DRAWING_FILES) {
  for (const [pattern, what] of UPSTREAM_SERVER_HINTS) {
    assert.ok(!pattern.test(FILES[name]), `${name} mentions ${what} — canvas sessions replaced it (ADR-0003)`);
  }
}

// --- The replaced upstream skill stays replaced ---------------------------

assert.ok(
  !fs.existsSync(join(repoRoot, 'skills')),
  'the upstream skills/ folder is back — the archdraw skill lives under plugin/skills/'
);

const cliRun = fs.readFileSync(join(repoRoot, 'src', 'cli', 'run.ts'), 'utf-8');
assert.ok(!cliRun.includes('install-skill'), 'the install-skill CLI command is back');
assert.ok(
  !fs.existsSync(join(repoRoot, 'src', 'cli', 'commands', 'install-skill.ts')),
  'src/cli/commands/install-skill.ts is back'
);

console.log(
  `skill-docs: all assertions passed (SKILL.md ${skillLines} lines, ${kinds.length} templates, ` +
    `${drawingBytes} bytes per drawing)`
);
