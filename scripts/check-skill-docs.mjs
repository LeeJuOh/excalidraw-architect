#!/usr/bin/env node
// The archdraw skill is a document, so its acceptance conditions are document
// conditions. This script holds the ones that can drift silently:
//
//   - SKILL.md stays under its line budget (spec 7-4)
//   - there are twelve diagram-kind templates, each with the five sections in
//     order, the must-draw section among them (redesign spec, Testing
//     Decisions 2)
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
// The redesign spec fixes twelve diagram kinds. The count lives here once.
const TEMPLATE_COUNT = 12;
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
const ops = read('references', 'canvas-ops.md');
const saving = read('references', 'saving.md');

const templatesDir = join(skillDir, 'references', 'templates');
const templateFiles = fs.existsSync(templatesDir)
  ? fs.readdirSync(templatesDir).filter((file) => file.endsWith('.md'))
  : [];

// The files the agent reads while drawing, by the name a failure should print.
const FILES = {
  'SKILL.md': skill,
  'references/canvas-ops.md': ops,
  'references/saving.md': saving,
  ...Object.fromEntries(
    templateFiles.map((file) => [`references/templates/${file}`, read('references', 'templates', file)])
  )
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

assert.match(skill, /^disable-model-invocation: true$/m, 'SKILL.md stays manual-only');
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

// --- The diagram-kind templates ------------------------------------------

assert.equal(
  templateFiles.length,
  TEMPLATE_COUNT,
  `references/templates/ holds ${templateFiles.length} templates, expected ${TEMPLATE_COUNT}`
);

// Every template is titled, and carries the five sections in order, each once.
// The must-draw section holds at least one item.
for (const file of templateFiles) {
  const doc = FILES[`references/templates/${file}`];
  assert.match(doc, /^# \S/m, `templates/${file} has no title`);
  const headings = doc.split('\n').filter((line) => line.startsWith('## '));
  assert.deepEqual(headings, TEMPLATE_SECTIONS, `templates/${file} does not have the five sections in order`);
  const from = doc.indexOf('## Must draw\n') + '## Must draw\n'.length;
  const mustDraw = doc.slice(from, doc.indexOf('\n## ', from)).trim();
  assert.match(mustDraw, /^- \S/m, `templates/${file} has nothing under "## Must draw"`);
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

console.log(`skill-docs: all assertions passed (SKILL.md ${skillLines} lines, ${templateFiles.length} templates)`);
