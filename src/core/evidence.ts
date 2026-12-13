import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

export const EVIDENCE_TAGS = ['code', 'design', 'log'] as const;
export type EvidenceTag = typeof EVIDENCE_TAGS[number];

export interface Evidence {
  tag: EvidenceTag;
  path?: string;
  quote?: string;
  // Code evidence only. Set: the quote is read from the file as that commit
  // has it. Unset: from the file as it is now, uncommitted edits included.
  commit?: string;
}

export interface EvidenceProblem {
  id: string;
  type: string;
  path?: unknown;
  commit?: unknown;
  quote?: unknown;
  reason: string;
}

interface EvidenceCarrier {
  id: string;
  type: string;
  evidence?: unknown;
}

// Whitespace is dropped on both sides, so a multi-line call quoted on one line
// with no space at the break still matches.
function stripWhitespace(text: string): string {
  return text.replace(/\s+/g, '');
}

function countOccurrences(haystack: string, needle: string): number {
  let count = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + 1)) count++;
  return count;
}

function isInsideOrRoot(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

// Lower case: on a case-insensitive disk `.GIT/config` opens `.git/config`.
function hasGitSegment(relative: string): boolean {
  return relative.split(/[\\/]+/).some(segment => segment.toLowerCase() === '.git');
}

// A hash only. A branch, a tag or HEAD moves, so it would not say which
// version was read. It is also the only text that reaches a git argument.
const COMMIT_HASH = /^[0-9a-f]{7,64}$/i;

function shapeProblem(evidence: unknown): string | null {
  if (typeof evidence !== 'object' || evidence === null || Array.isArray(evidence)) {
    return 'evidence must be an object {tag, path, quote}';
  }
  const { tag, path: file, quote, commit } = evidence as Record<string, unknown>;
  if (!EVIDENCE_TAGS.includes(tag as EvidenceTag)) {
    return `tag must be one of ${EVIDENCE_TAGS.join(', ')}`;
  }
  if (file !== undefined && typeof file !== 'string') return 'path must be a string';
  if (quote !== undefined && typeof quote !== 'string') return 'quote must be a string';
  if (commit !== undefined) {
    if (typeof commit !== 'string') return 'commit must be a string';
    if (tag !== 'code') return 'only code evidence takes a commit';
    if (!COMMIT_HASH.test(commit)) {
      return 'commit must be a commit hash of 7 or more hex digits, not a branch, a tag or HEAD';
    }
  }
  if (tag === 'code') {
    if (typeof file !== 'string' || file.trim() === '') return 'code evidence needs a path';
    if (typeof quote !== 'string' || stripWhitespace(quote) === '') return 'code evidence needs a quote';
  }
  return null;
}

function pathProblem(file: string): string | null {
  if (path.isAbsolute(file) || /^[a-zA-Z]:/.test(file)) {
    return 'path must be relative to the project root';
  }
  if (file.split(/[\\/]+/).includes('..')) return 'path must stay inside the project root';
  if (hasGitSegment(file)) return 'path must not point into .git';
  return null;
}

function quoteProblem(text: string, quote: string, where: string): string | null {
  const count = countOccurrences(stripWhitespace(text), stripWhitespace(quote));
  if (count === 0) return `the quote is not in the file${where}`;
  if (count > 1) {
    return `the quote is in the file ${count} times${where}; narrow it to one place by adding the text right next to it`;
  }
  return null;
}

function currentFileProblem(projectRoot: string, file: string, quote: string): string | null {
  const root = fs.realpathSync(projectRoot);
  let target: string;
  try {
    target = fs.realpathSync(path.join(root, file));
  } catch {
    return 'the file does not exist';
  }
  if (!isInsideOrRoot(root, target)) return 'path must stay inside the project root (it is a link to outside)';
  if (hasGitSegment(path.relative(root, target))) return 'path must not point into .git';
  if (!fs.statSync(target).isFile()) return 'path is not a file';

  let text: string;
  try {
    text = fs.readFileSync(target, 'utf-8');
  } catch {
    return 'the file cannot be read';
  }
  return quoteProblem(text, quote, '');
}

type Read<T> = { ok: T } | { problem: string };

// "cannot be checked" opens every reason where the named version could not be
// read at all. The file as it is now never stands in for it: the same words
// in another version would pass for code that the named commit does not have.
const CANNOT_CHECK = 'cannot be checked';

// Reads files as a commit has them. One per check, so twenty arrows that cite
// one file at one commit start git four times, not eighty.
class CommitFiles {
  private readonly commits = new Map<string, Read<string>>();
  private readonly files = new Map<string, Read<string>>();
  private readonly env: NodeJS.ProcessEnv;

  constructor(private readonly root: string) {
    // The caller's GIT_DIR or GIT_WORK_TREE would point git at another
    // repository than the project's.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
    this.env = {
      ...env,
      // No pathspec magic in a path.
      GIT_LITERAL_PATHSPECS: '1',
      // No download of an object a partial clone left out.
      GIT_NO_LAZY_FETCH: '1',
      // The objects the hash names, not ones `git replace` put in their place.
      GIT_NO_REPLACE_OBJECTS: '1',
      GIT_OPTIONAL_LOCKS: '0'
    };
  }

  // The problem is the first line git wrote.
  private git(args: string[], input?: string): Read<string> {
    try {
      const ok = execFileSync('git', args, {
        cwd: this.root, env: this.env, encoding: 'utf-8', maxBuffer: 256 * 1024 * 1024,
        timeout: 10_000, input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'], windowsHide: true
      });
      return { ok };
    } catch (error) {
      const { code, status, stderr } = error as { code?: string; status?: number | null; stderr?: string };
      if (typeof status !== 'number') return { problem: `git could not be run (${code ?? 'no exit status'})` };
      const said = (stderr ?? '').trim().split('\n')[0] || `git ${args[0]} failed`;
      return { problem: /not a git repository/.test(said) ? 'the project is not a git repository' : said };
    }
  }

  // The full hash of the one commit whose hash starts with these digits. Git's
  // own name lookup is not used: it would take a branch or a tag whose name is
  // these digits, and would follow a tag object to its commit.
  resolve(commit: string): Read<string> {
    let resolved = this.commits.get(commit);
    if (!resolved) {
      resolved = this.resolveUncached(commit.toLowerCase());
      this.commits.set(commit, resolved);
    }
    return resolved;
  }

  private resolveUncached(digits: string): Read<string> {
    const objects = this.git(['rev-parse', `--disambiguate=${digits}`]);
    if (!('ok' in objects)) return { problem: `${CANNOT_CHECK}: ${objects.problem}` };
    const hashes = objects.ok.split('\n').filter(Boolean);
    // "<hash> <type> <size>" for each.
    const types = hashes.length === 0 ? { ok: '' } : this.git(['cat-file', '--batch-check'], hashes.join('\n') + '\n');
    if (!('ok' in types)) return { problem: `${CANNOT_CHECK}: ${types.problem}` };
    // Git cuts digits beyond the length of its hashes, so a hash with more
    // digits than it has would find the commit; the hash must start with all of them.
    const commits = types.ok.split('\n').map(line => line.split(' '))
      .filter(([hash, type]) => type === 'commit' && hash!.startsWith(digits)).map(([hash]) => hash!);
    if (commits.length === 1) return { ok: commits[0]! };
    return {
      problem: commits.length === 0
        ? `${CANNOT_CHECK}: commit ${digits} is not in this clone`
        : `${CANNOT_CHECK}: ${commits.length} commits start with ${digits}; give the full hash`
    };
  }

  read(hash: string, file: string): Read<string> {
    const key = `${hash}\0${file}`;
    let text = this.files.get(key);
    if (!text) {
      text = this.readUncached(hash, file);
      this.files.set(key, text);
    }
    return text;
  }

  private readUncached(hash: string, file: string): Read<string> {
    // A path that ends in `/` or `/.` names a folder, where git would list
    // what is in it, or nothing at all when it follows a file name.
    const segments = file.split('/');
    if (['', '.'].includes(segments.at(-1)!)) return { problem: 'path is not a file in that commit' };
    const names = segments.filter(segment => segment !== '' && segment !== '.');
    const entry = this.find(hash, names);
    if (!('ok' in entry)) return { problem: `${CANNOT_CHECK}: ${entry.problem}` };
    if (!entry.ok) return { problem: 'the file is not in that commit' };
    if (entry.ok.type !== 'blob') return { problem: 'path is not a file in that commit' };
    if (entry.ok.mode === '120000') return { problem: 'path is a link in that commit; give the path of the file it points to' };
    const blob = this.git(['cat-file', 'blob', entry.ok.object]);
    if (!('ok' in blob)) return { problem: `${CANNOT_CHECK}: ${blob.problem}` };
    return blob;
  }

  // The commit's entry for the path, spelled exactly as given. A name with a
  // letter that can be kept composed or apart (한, é) may be kept the other
  // way than it was written, and a disk on macOS answers to both. Such a path
  // is then followed from the top of the repository one name at a time: in
  // each folder the name as written wins, else the only name that differs
  // from it in composition alone. The project root's own folders are part of
  // that path when the root is a folder inside the repository.
  private find(hash: string, names: string[]): Read<TreeEntry | undefined> {
    const whole = names.join('/');
    // `./` reads the path under the project root, and keeps a leading `:`
    // from meaning the repository's top.
    const exact = this.list(hash, { underRoot: `./${whole}` });
    if (!('ok' in exact)) return exact;
    const asWritten = exact.ok.find(entry => entry.name === whole);
    const oneSpelling = (text: string): boolean => text.normalize('NFC') === text && text.normalize('NFD') === text;
    if (asWritten || (oneSpelling(whole) && oneSpelling(this.root))) return { ok: asWritten };

    const above = this.git(['rev-parse', '--show-prefix']);
    if (!('ok' in above)) return above;
    const fromTop = [...above.ok.trim().split('/').filter(Boolean), ...names];
    let folder = '';
    for (const [at, name] of fromTop.entries()) {
      const inside = this.list(hash, { fromTop: folder });
      if (!('ok' in inside)) return inside;
      const alike = inside.ok.filter(entry => entry.name.slice(folder.length).normalize('NFC') === name.normalize('NFC'));
      const entry = alike.find(found => found.name === folder + name) ?? (alike.length === 1 ? alike[0] : undefined);
      if (!entry || at === fromTop.length - 1) return { ok: entry };
      if (entry.type !== 'tree') return { ok: undefined };
      folder = `${entry.name}/`;
    }
    return { ok: undefined };
  }

  // What the commit has at a path, or in a folder when the path ends in `/`.
  // Without a path, what it has at the top of the repository.
  private list(hash: string, where: { underRoot: string } | { fromTop: string }): Read<TreeEntry[]> {
    const paths = 'underRoot' in where
      ? ['--', where.underRoot]
      : ['--full-tree', ...(where.fromTop === '' ? [] : ['--', where.fromTop])];
    // Git on macOS composes the letters of a path it is given, so it would
    // never find a name the commit keeps apart.
    const listed = this.git(['-c', 'core.precomposeunicode=false', 'ls-tree', '-z', hash, ...paths]);
    if (!('ok' in listed)) return listed;
    // "<mode> <type> <object>\t<name>\0"
    return {
      ok: listed.ok.split('\0').filter(Boolean)
        .map(line => /^(?<mode>\d+) (?<type>\w+) (?<object>[0-9a-f]+)\t(?<name>[^]*)$/.exec(line)?.groups as TreeEntry | undefined)
        .filter(entry => entry !== undefined)
    };
  }
}

interface TreeEntry {
  mode: string;
  type: string;
  object: string;
  name: string;
}

interface Checked {
  problem: string | null;
  // The full hash of the commit the evidence names, however many digits it gave.
  fullCommit?: string;
}

function commitFileProblem(files: CommitFiles, file: string, quote: string, commit: string): Checked {
  const hash = files.resolve(commit);
  if (!('ok' in hash)) return { problem: hash.problem };
  const text = files.read(hash.ok, file);
  if (!('ok' in text)) return { problem: text.problem };
  return { problem: quoteProblem(text.ok, quote, ' at that commit'), fullCommit: hash.ok };
}

function check(evidence: Record<string, unknown>, projectRoot: string, files: CommitFiles): Checked {
  const shape = shapeProblem(evidence);
  if (shape) return { problem: shape };
  if (evidence.tag !== 'code') return { problem: null };
  const { path: file, quote, commit } = evidence as { path: string; quote: string; commit?: string };
  const outside = pathProblem(file);
  if (outside) return { problem: outside };
  if (commit === undefined) return { problem: currentFileProblem(projectRoot, file, quote) };
  return commitFileProblem(files, file, quote, commit);
}

function inspect(elements: EvidenceCarrier[], projectRoot: string): { problems: EvidenceProblem[]; fullCommits: Map<EvidenceCarrier, string> } {
  const problems: EvidenceProblem[] = [];
  const fullCommits = new Map<EvidenceCarrier, string>();
  const files = new CommitFiles(projectRoot);
  for (const element of elements) {
    if (element.evidence === undefined || element.evidence === null) continue;
    const evidence = element.evidence as Record<string, unknown>;
    const { problem, fullCommit } = check(evidence, projectRoot, files);
    if (problem) {
      problems.push({
        id: element.id, type: element.type, path: evidence.path, commit: evidence.commit, quote: evidence.quote,
        reason: problem
      });
    } else if (fullCommit !== undefined) {
      fullCommits.set(element, fullCommit);
    }
  }
  return { problems, fullCommits };
}

export function findEvidenceProblems(elements: EvidenceCarrier[], projectRoot: string): EvidenceProblem[] {
  return inspect(elements, projectRoot).problems;
}

function describeProblem(problem: EvidenceProblem): string {
  const parts = [`${problem.type} ${problem.id}`];
  if (problem.path !== undefined) parts.push(`path ${JSON.stringify(problem.path)}`);
  if (problem.commit !== undefined) parts.push(`commit ${JSON.stringify(problem.commit)}`);
  if (problem.quote !== undefined) parts.push(`quote ${JSON.stringify(problem.quote)}`);
  return `- ${parts.join(', ')}: ${problem.reason}`;
}

export function describeStaleEvidence(problems: EvidenceProblem[]): string {
  if (problems.length === 0) return '';
  return [
    `Evidence no longer checks out for ${problems.length} element(s); they were placed as saved:`,
    ...problems.map(describeProblem)
  ].join('\n') + '\n\n';
}

// Refuses the write when any evidence is wrong. Evidence that passes with an
// abbreviated commit gets the full hash, which stays one commit as the
// repository grows.
export function assertEvidence(elements: EvidenceCarrier[], projectRoot: string): void {
  const { problems, fullCommits } = inspect(elements, projectRoot);
  if (problems.length === 0) {
    for (const [element, commit] of fullCommits) {
      element.evidence = { ...(element.evidence as Evidence), commit };
    }
    return;
  }
  const named = problems.some(problem => problem.commit !== undefined);
  throw new Error([
    `Evidence check failed for ${problems.length} element(s); nothing was created or changed.`,
    ...problems.map(describeProblem),
    'Fix each one in one of two ways: correct the quote so it is code text that appears exactly once in that file, ' +
    'or, if you cannot confirm the relationship in code, remove the code evidence, keep the line solid, ' +
    'and end its label with the line "unknown: <what you could not confirm>".',
    ...(named ? [
      'Evidence with a commit is read only from the file as that commit has it, never from the file as it is now. ' +
      'Code a change removed is in the commit before the change, and code it added or changed is in the commit after it.'
    ] : [])
  ].join('\n'));
}
