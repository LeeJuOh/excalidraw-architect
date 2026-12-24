import { CliUsageError, parseArgs } from '../args.js';
import { canvasGuide } from '../../core/canvas-guide.js';

// The CLI's way to the drawing spec, for installs with no MCP server to serve
// `guide://canvas`. It reads the packaged file, so it needs no canvas.
export async function guide(argv: string[]): Promise<void> {
  const { positionals } = parseArgs(argv, {});
  const [part] = positionals;
  const spec = canvasGuide();
  const text = part === undefined ? spec.text : spec.parts.get(part);
  if (text === undefined || positionals.length > 1) {
    throw new CliUsageError(`Usage: guide [${[...spec.parts.keys()].join('|')}]`);
  }
  process.stdout.write(text);
}
