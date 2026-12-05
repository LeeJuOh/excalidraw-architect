import fs from 'fs';
import path from 'path';
import os from 'os';
import { parseArgs, CliUsageError, readStdin } from '../args.js';
import { printJson, note, requireBrowserClient } from '../util.js';
import {
  canvasUrl,
  getElements,
  getElementsWithRevisions,
  rememberRevisions,
  clearCanvas,
  exportImage,
  sendMermaid,
  recordSave,
  getSaveState
} from '../../core/canvas-client.js';
import { buildSceneFile, importScene, writeOutputFile } from '../../core/scene-io.js';
import { wrapSceneAsObsidianMd } from '../../core/obsidian-md.js';
import { describeScene } from '../../core/describe.js';
import { exportToExcalidrawUrl } from '../../core/share-url.js';

async function readTextFileOrStdin(inputPath: string | undefined): Promise<string> {
  if (!inputPath || inputPath === '-') return await readStdin();
  return fs.readFileSync(path.resolve(inputPath), 'utf-8');
}

export async function describe(argv: string[]): Promise<void> {
  parseArgs(argv, {});
  const { elements, revisions } = await getElementsWithRevisions();
  rememberRevisions(revisions);
  // Plain text by design: this is the human/agent-readable scene summary
  process.stdout.write(describeScene(elements) + '\n');
}

export async function screenshot(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv, {
    out: { takesValue: true },
    format: { takesValue: true },
    frame: { takesValue: true },
    'no-background': { takesValue: false },
    force: { takesValue: false }
  });

  const format = (flags.format as string | undefined) ?? 'png';
  if (format !== 'png' && format !== 'svg') {
    throw new CliUsageError('--format must be png or svg');
  }

  await requireBrowserClient('screenshot');

  const result = await exportImage(format, !flags['no-background'], flags.frame as string | undefined);

  let outPath = flags.out as string | undefined;
  if (!outPath && format === 'svg') {
    process.stdout.write(result.data + '\n');
    return;
  }
  if (!outPath) {
    outPath = path.join(os.tmpdir(), `excalidraw-screenshot-${Date.now()}.png`);
  }

  const resolved = path.resolve(outPath);
  writeOutputFile(
    resolved,
    format === 'svg' ? result.data : Buffer.from(result.data, 'base64'),
    Boolean(flags.force)
  );
  printJson({ success: true, file: resolved, format, ...(await getSaveState() ?? {}) });
}

export async function exportCmd(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv, {
    out: { takesValue: true },
    format: { takesValue: true },
    frame: { takesValue: true },
    force: { takesValue: false }
  });

  const outPath = typeof flags.out === 'string' ? flags.out : undefined;
  // A .md out path means an Obsidian vault destination, where raw .excalidraw
  // JSON only opens in the Excalidraw plugin's compatibility mode.
  const format = (flags.format as string | undefined)
    ?? (outPath?.endsWith('.md') ? 'obsidian' : 'json');
  if (format !== 'json' && format !== 'obsidian') {
    throw new CliUsageError('--format must be json or obsidian');
  }

  const { scene, elementCount, frameIds, canvasElements, revisions } = await buildSceneFile({ frame: flags.frame as string | undefined });
  const output = format === 'obsidian'
    ? wrapSceneAsObsidianMd(scene)
    : JSON.stringify(scene, null, 2);

  if (outPath) {
    const resolved = path.resolve(outPath);
    writeOutputFile(resolved, output, Boolean(flags.force));
    await recordSave(resolved, frameIds, canvasElements);
    printJson({ success: true, file: resolved, elements: elementCount, format });
    return;
  }

  // Only the scene on stdout shows the caller the drawings; a file does not.
  rememberRevisions(revisions);
  process.stdout.write(output + '\n');
}

export async function importCmd(argv: string[]): Promise<void> {
  const { positionals } = parseArgs(argv, {});

  const input = positionals[0];
  let source: { filePath: string } | { data: string };
  if (input && input !== '-') {
    source = { filePath: path.resolve(input) };
  } else {
    const data = await readStdin();
    if (!data.trim()) {
      throw new CliUsageError('No scene provided (pass a .excalidraw / .excalidraw.md file or pipe JSON to stdin)');
    }
    source = { data };
  }
  const result = await importScene(source);

  printJson({
    success: true,
    staleEvidence: result.staleEvidence,
    imported: result.count,
    files: result.fileCount,
    frames: result.frames,
    unnamedFrames: result.unnamedFrames
  });
}

export async function mermaid(argv: string[]): Promise<void> {
  const { positionals } = parseArgs(argv, {});

  const diagram = await readTextFileOrStdin(positionals[0]);
  if (!diagram.trim()) {
    throw new CliUsageError('No Mermaid diagram provided (pass a file or pipe to stdin)');
  }

  // Conversion happens in the browser (mermaid-to-excalidraw needs DOM access)
  await requireBrowserClient('mermaid conversion');

  const result = await sendMermaid(diagram);
  note(`Conversion happens in the open canvas tab at ${canvasUrl()}.`);
  printJson({ success: result.success ?? true, message: result.message });
}

export async function share(argv: string[]): Promise<void> {
  parseArgs(argv, {});
  const elements = await getElements();
  const url = await exportToExcalidrawUrl(elements);
  printJson({ success: true, url });
}

export async function clear(argv: string[]): Promise<void> {
  const { flags } = parseArgs(argv, { yes: { takesValue: false } });
  if (!flags.yes) {
    throw new CliUsageError('clear wipes the whole canvas; pass --yes to confirm');
  }

  const result = await clearCanvas();
  printJson({ success: true, cleared: result.count ?? 0 });
}
