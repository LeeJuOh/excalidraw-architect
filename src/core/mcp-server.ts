import { McpServer, fromJsonSchema } from '@modelcontextprotocol/server';
import type { JsonSchemaType, McpRequestContext, McpServerFactory } from '@modelcontextprotocol/server';
import logger from '../utils/logger.js';
import { packageName, packageVersion } from './version.js';
import { tools } from './mcp-tools.js';
import { callExcalidrawTool } from './mcp-dispatch.js';
import { canvasGuide, CANVAS_GUIDE_URI } from './canvas-guide.js';
import { skillGuide, SKILL_PROMPT_NAME } from './skill-guide.js';

const SERVER_NAME = packageName();
const SERVER_DESCRIPTION =
  'Programmatic canvas toolkit for Excalidraw with file I/O, image export, and real-time sync';
const SERVER_VERSION = packageVersion();

// `tools/list`, `server/discover` and the guide resource are cacheable results
// on 2026-07-28 (SEP-2549): all are derived from static package contents — the
// tool table in `mcp-tools.ts` and the markdown read once at startup — so a
// short shared TTL is safe. Canvas contents are never described by these
// results — element data only ever travels through `tools/call`, which is not
// a cacheable operation.
const STATIC_SURFACE_CACHE_HINT = { ttlMs: 300_000, cacheScope: 'public' as const };

/**
 * Builds a fresh MCP server instance exposing the Excalidraw toolkit.
 *
 * One instance serves exactly one serving unit (one stdio connection, or one
 * discarded `server/discover` probe), which is why nothing canvas-related is
 * stored on it — see `core/canvas-state.ts`. The same factory backs both
 * protocol eras, so the advertised tools and their behaviour are identical
 * whether the client opened with `initialize` (2025) or with the per-request
 * `_meta` envelope (2026-07-28).
 */
export function createExcalidrawMcpServer(ctx?: McpRequestContext): McpServer {
  // Throws if a served file is gone, rather than serving nothing.
  const guide = canvasGuide();
  const skill = skillGuide();

  const server = new McpServer(
    {
      name: SERVER_NAME,
      version: SERVER_VERSION,
      description: SERVER_DESCRIPTION
    },
    {
      capabilities: { tools: {}, resources: {}, prompts: {} },
      instructions: guide.summary,
      cacheHints: {
        'tools/list': STATIC_SURFACE_CACHE_HINT,
        'server/discover': STATIC_SURFACE_CACHE_HINT,
        'resources/list': STATIC_SURFACE_CACHE_HINT,
        'resources/read': STATIC_SURFACE_CACHE_HINT
      }
    }
  );

  server.registerResource(
    'canvas-guide',
    CANVAS_GUIDE_URI,
    {
      title: 'Canvas drawing guide',
      description:
        'Palette, sizing, coordinate formula, arrow binding and line notation for drawing on this canvas.',
      mimeType: 'text/markdown'
    },
    uri => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: guide.text }] })
  );

  for (const [part, text] of guide.parts) {
    server.registerResource(
      `canvas-guide-${part}`,
      `${CANVAS_GUIDE_URI}/${part}`,
      { title: `Canvas drawing guide: ${part}`, mimeType: 'text/markdown' },
      uri => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text }] })
    );
  }

  for (const reference of skill.references) {
    server.registerResource(
      reference.path,
      reference.uri,
      { title: reference.title, mimeType: 'text/markdown' },
      uri => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: reference.text }] })
    );
  }

  server.registerPrompt(SKILL_PROMPT_NAME, { description: skill.description }, () => ({
    messages: [{ role: 'user', content: { type: 'text', text: skill.body } }]
  }));

  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        ...(tool.description !== undefined ? { description: tool.description } : {}),
        // `Tool['inputSchema']` is the spec's open JSON value shape; the
        // validator wants a JSON Schema. The tool table above is the authority
        // for both, so reuse it verbatim rather than re-authoring the schemas.
        inputSchema: fromJsonSchema<Record<string, unknown>>(tool.inputSchema as JsonSchemaType)
      },
      async (args: Record<string, unknown>) => callExcalidrawTool(tool.name, args)
    );
  }

  logger.debug('Built Excalidraw MCP server instance', {
    era: ctx?.era ?? 'unknown',
    toolCount: tools.length
  });

  return server;
}

/**
 * The factory handed to the SDK's serving entries (`serveStdio`). It is called
 * once per connection with the era the connection negotiated.
 */
export const excalidrawMcpServerFactory: McpServerFactory = ctx => createExcalidrawMcpServer(ctx);
