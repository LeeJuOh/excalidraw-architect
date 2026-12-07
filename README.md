# excalidraw-architect

[한국어](README.ko.md)

A Claude Code / Codex plugin that lets a backend developer and an agent trade architecture as pictures instead of text, on a live [Excalidraw](https://excalidraw.com) canvas.

The canvas comes from [yctimlin/mcp_excalidraw](https://github.com/yctimlin/mcp_excalidraw): the agent can draw, look at its own work via screenshots, and read what you change in the browser. What this fork adds is judgement — an `archdraw` skill that decides **when a picture helps and which kind of picture answers the question**, instead of defaulting to a box-and-arrow component diagram for every question.

## What's different

- **Steps in by itself, asks before drawing.** When your work turns on how something is structured or how it flows — a question, a design or plan you want reviewed, a change to look over — the agent answers in text first, then offers in one line to draw it. "Draw it" draws at once; "don't ask, just draw" and "text only" hold for the rest of the conversation. A question one line answers gets no offer.
- **Twelve kinds of diagram, one template each.** Use case, system structure, code structure, data model, deployment structure, sequence, flow and branch, state, timeline, data flow, technical concept, work order. Each template lists what that kind must draw — a system structure always shows who starts the flow, the external systems and the stores, grouped by domain — so nothing the question needs goes missing.
- **The canvas checks the drawing.** A write's response lists overlaps and clipped labels; the agent fixes them and looks at a screenshot before it shows you the drawing. The canvas adds each drawing's legend itself.
- **Your edits win.** If you change a drawing in the browser, a write from an agent that has not read it again is refused instead of overwriting your change. If you moved a box, that placement stays.
- **Deeper and wider without losing the picture.** Asking about one part adds a zoom-in drawing beside the whole; a new topic gets a new drawing beside the old ones. One drawing can be exported as an image for a PR.
- **Throwaway by default.** Diagrams are explanation until you say "keep it"; then they are promoted to a proper drawing and exported into your repo.

## Install

Four channels, one skill folder. The two plugin channels register the MCP server, so the agent drives the canvas through MCP tools; `npx skills add` copies the skill only, and it falls back to the bundled CLI shim. Registering the MCP server alone works in any MCP client; the server hands out the same skill as the MCP prompt `archdraw`.

| Channel | Install | Call it |
|---|---|---|
| Claude Code plugin | `/plugin marketplace add LeeJuOh/excalidraw-architect`, then `/plugin install excalidraw-architect@excalidraw-architect` | `/excalidraw-architect:archdraw <what you want drawn>` — plain `/archdraw` when nothing else claims the name |
| Codex plugin | `codex plugin marketplace add LeeJuOh/excalidraw-architect`, then `codex plugin add excalidraw-architect@excalidraw-architect` (a bare folder under `~/.codex/plugins` is not discovered) | `$excalidraw-architect:archdraw`, or pick it in `/skills`; in ChatGPT desktop pick the `@excalidraw-architect` plugin |
| Any Agent Skills host | `npx skills add LeeJuOh/excalidraw-architect --skill archdraw -g --agent <host> -y` | `$archdraw` in Codex; `/archdraw` in Claude Code |
| MCP server only (Claude Desktop, Cursor, any MCP client) | Register the stdio command `npx -y excalidraw-architect@latest`; in Claude Code: `claude mcp add archdraw -- npx -y excalidraw-architect@latest` | Call the MCP prompt `archdraw`; in Claude Code: `/mcp__archdraw__archdraw` |

Use `codex` or `claude-code` for `<host>`. Keep `--agent` explicit: auto-detection can install the skill for only the agent that happens to be running. `-g` installs it for every project; omit `-g` only when you want the skill in the current project.

`@latest` is how this channel gets updates: there is no plugin to update.

You rarely need to call the skill: the agent picks it when your work turns on structure or flow, answers in text, and offers to draw. Calling it by name, as in the table, still works.

**The first run needs internet.** The canvas server is not in this repo; the skill fetches it from npm (`npx -y excalidraw-architect@<version>`) the first time you draw. So the first command is slow, and it fails without network — including under Codex's default sandbox, which blocks it.

Hacking on the server itself? `npm run build`, then start `claude`/`codex` from a shell with `ARCHDRAW_BIN=<repo>/dist/bin.js`: both the MCP path and the CLI fallback then run your build instead of the published package.

## Upstream

This is a fork of [yctimlin/mcp_excalidraw](https://github.com/yctimlin/mcp_excalidraw) (MIT). For the canvas server, CLI, and MCP tools, see the upstream README. The original copyright notice is kept in [LICENSE](LICENSE).

## License

MIT.
