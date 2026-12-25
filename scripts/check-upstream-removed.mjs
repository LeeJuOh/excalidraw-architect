#!/usr/bin/env node
// This fork deleted parts of upstream (yctimlin/mcp_excalidraw). A merge from
// upstream can bring them back without a conflict. This script reads the tree
// and fails when one is back, naming each and why it was deleted.
//
// It holds the removals that leave a trace in a file. The ones that show only
// when the code runs have their own tests:
//   - the read_diagram_guide tool                    scripts/check-mcp-stdio.mjs
//   - CLI start/stop/status, --url, the pid file and
//     the canvas that started with the MCP server    scripts/check-sessions.mjs
//   - the export that re-sent the scene to the tab   tests/browser/scene-reload.spec.mjs
//   - the upstream skills/ folder and install-skill  scripts/check-skill-docs.mjs
//
// Reads files only; needs no build.

import fs from 'node:fs';
import path, { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const exists = (file) => fs.existsSync(join(repoRoot, file));
const read = (file) => fs.readFileSync(join(repoRoot, file), 'utf-8');

const NO_DOCKER = 'the shim fetches only the npm package, so nothing pulls a Docker image (ADR-0002)';
const ONE_SERVER_PER_SESSION = 'a canvas server starts only from session_start (ADR-0003)';
const GUIDE_IS_A_RESOURCE = 'the guide is the resource guide://canvas, read from docs/canvas-guide.md (ADR-0006)';
const EXPORT_PATHS =
  'export limits the file type, not the path: the calling agent already has the file access of its host';
const NO_CORS = 'another site must not read or write the canvas server (scripts/check-origin.mjs)';

/** @type {string[]} */
const back = [];

// --- Files ----------------------------------------------------------------

const REMOVED_FILES = [
  ['.github/workflows/docker.yml', NO_DOCKER],
  ['docker-compose.yml', NO_DOCKER],
  ['.dockerignore', NO_DOCKER],
  ['src/core/design-guide.ts', GUIDE_IS_A_RESOURCE],
  ['src/core/pidfile.ts', ONE_SERVER_PER_SESSION],
  ['src/core/spawn.ts', ONE_SERVER_PER_SESSION]
];
for (const [file, why] of REMOVED_FILES) {
  if (exists(file)) back.push(`${file} — delete it: ${why}`);
}
for (const file of fs.readdirSync(repoRoot).filter((name) => name.startsWith('Dockerfile'))) {
  back.push(`${file} — delete it: ${NO_DOCKER}`);
}

// --- Settings ---------------------------------------------------------------

const pkg = JSON.parse(read('package.json'));
for (const script of ['canvas', 'production']) {
  if (pkg.scripts?.[script] !== undefined) {
    back.push(`package.json script "${script}" — delete it: ${ONE_SERVER_PER_SESSION}`);
  }
}
for (const name of ['cors', '@types/cors']) {
  if (pkg.dependencies?.[name] !== undefined || pkg.devDependencies?.[name] !== undefined) {
    back.push(`package.json dependency "${name}" — delete it: ${NO_CORS}`);
  }
}

if (/\bproxy\s*:/.test(read('vite.config.js'))) {
  back.push(`vite.config.js server.proxy — delete it: ${ONE_SERVER_PER_SESSION}`);
}

const ignoresDocs = read('.gitignore')
  .split('\n')
  .some((line) => /^\/?docs\/?$/.test(line.trim()));
if (ignoresDocs) {
  back.push('.gitignore ignores docs/ — delete that line: docs/ holds the ADRs and the canvas guide the npm package ships');
}

// --- Source -------------------------------------------------------------------

const REMOVED_FROM_SOURCE = [
  [/\bsanitizeFilePath\b/, 'sanitizeFilePath', EXPORT_PATHS],
  [/\bALLOWED_EXPORT_DIR\b/, 'ALLOWED_EXPORT_DIR', EXPORT_PATHS],
  [/\bEXCALIDRAW_EXPORT_DIR\b/, 'EXCALIDRAW_EXPORT_DIR', EXPORT_PATHS],
  [/from\s+['"]cors['"]|require\(\s*['"]cors['"]\s*\)/, 'the cors middleware', NO_CORS]
];
const sources = fs
  .readdirSync(join(repoRoot, 'src'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
  .map((entry) => join(entry.parentPath, entry.name));
for (const file of sources) {
  const text = fs.readFileSync(file, 'utf-8');
  for (const [pattern, what, why] of REMOVED_FROM_SOURCE) {
    if (pattern.test(text)) {
      back.push(`${path.relative(repoRoot, file)} uses ${what} — delete it: ${why}`);
    }
  }
}

if (back.length > 0) {
  console.error('This fork deleted these, and they are back (an upstream merge does this):');
  for (const item of back) console.error(`  - ${item}`);
  process.exit(1);
}

console.log('upstream-removed: nothing this fork deleted is back.');
