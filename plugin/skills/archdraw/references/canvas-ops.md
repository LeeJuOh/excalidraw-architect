# Canvas operations

How the archdraw skill talks to the canvas: which call does what, and what an
element looks like on the way in. The **CLI fallback** section near the end is
for one case only — the skill was installed with `npx skills add`, so no MCP
server was registered and there are no archdraw tools in your list.

Sizes, colors, placement, drawing order and line notation are **not** here.
They live in the resource `guide://canvas`, which the server serves. Read that
before drawing. On the CLI fallback there is no resource to read:
`scripts/archdraw guide` prints the same text.

## Tools and their CLI equivalents

Same canvas, same semantics; only the transport differs. MCP results land in
your context and a screenshot comes back as an image followed by the save
state as JSON (`drawings`, `snapshot`). The CLI prints JSON on stdout
(`describe` prints plain text) and a screenshot as a file path you then read,
with the same `drawings` and `snapshot` beside it. Every CLI command that
touches a canvas also takes `--session <key>`; the MCP tools take no key,
because the MCP process stays attached to one canvas session.

| What you want | MCP tool | CLI |
|---|---|---|
| Read the drawing spec | resource `guide://canvas` | `guide` |
| Create many elements at once | `batch_create_elements` | `add` (file, `-`, or piped stdin) |
| Create one element | `create_element` | `add --one '{...}'` |
| Create, update and delete in one call | — | `apply` |
| Read one element | `get_element` | `get <id>` |
| Update one element | `update_element` | `update <id> --set '{...}'` |
| Delete elements | `delete_element` | `delete <id> [...]` |
| Find elements | `query_elements` | `query` |
| Describe the scene | `describe_scene` | `describe` |
| Look at the canvas | `get_canvas_screenshot` | `screenshot` |
| Read scene / theme / elements as a resource | `get_resource` | — |
| Move the camera | `set_viewport` | — |
| Align | `align_elements` | `arrange align` |
| Distribute | `distribute_elements` | `arrange distribute` |
| Group / ungroup | `group_elements`, `ungroup_elements` | `arrange group`, `arrange ungroup` |
| Lock / unlock | `lock_elements`, `unlock_elements` | `arrange lock`, `arrange unlock` |
| Duplicate | `duplicate_elements` | `arrange duplicate` |
| Export the scene, or one drawing (overwrite only when the user asks) | `export_scene` (`frame`, `force: true`) | `export --out <path> [--frame <name-or-id>] [--force]` |
| Load a drawing file as a copy on the canvas, beside what is there (clears nothing) | `import_scene` | `import <file>` |
| Export an image of the canvas, or of one drawing (overwrite only when the user asks) | `export_to_image` (`frame`, `force: true`) | `screenshot --out f.png [--frame <name-or-id>] [--force]`, `screenshot --format svg` |
| Share link | `export_to_excalidraw_url` | `share` |
| Save a snapshot (overwrite only when the user asks) | `snapshot_scene` (`force: true`) | `snapshot save <name> [--force]` |
| Restore a snapshot | `restore_snapshot` | `snapshot restore <name>` |
| List snapshots | — | `snapshot list` |
| Clear the canvas (user's word only) | `clear_canvas` | `clear --yes` |
| Mermaid onto the canvas | `create_from_mermaid` | `mermaid` |
| Open a canvas session (when you first draw) | `session_start` with `projectPath` | `session start --project <path>` |
| List canvas sessions | `session_list` | `session list` |
| Switch to another live canvas session | `session_attach` | — (pass its key as `--session`) |
| End a canvas session | `session_end` (no key: yours) | `session end <key>` |

## Element format

Both interfaces take the same agent-friendly shape and normalise it:

- **Labels** — put `"text": "My Label"` on any shape; it becomes Excalidraw's
  bound-label form for you.
- **Arrow binding** — `"startElementId"` and `"endElementId"`, as
  `guide://canvas` requires.
- **Custom ids** — give shapes your own `"id"` (`"auth-svc"`) so you can bind
  arrows to them in the same call and update them later. An id names one
  element on the whole canvas. Never give a new element an id that is
  already there: the write takes the old element out of its drawing and
  warns of nothing.
- **Frame (one diagram)** — `{"id": "order-flow", "type": "frame", "x": 0,
  "y": 0, "name": "<the question this diagram answers>"}` with its own top-left
  corner as `x`, `y`, and every element of the diagram
  carries `"frameId": "order-flow"`. Send the frame with its children in one
  batch; without `width`/`height` it takes their range plus 40. The server
  grows the frame when a child lands outside it, moves the children when the
  frame moves, and deletes them with the frame. A `frameId` that names no
  frame, or a frame inside a frame, rejects the whole batch.
- **Parts** — a store is a rectangle with `"part": "cylinder"`, a queue a
  rectangle with `"part": "queue"`. A part is one element: its id takes the
  label, the arrows, every update and the delete. The server draws the cap or
  the bars as a locked line and redraws it when the part changes; never draw
  or address that line. To turn a part into another type, delete it and
  create it again.
- **Change badges**. Set `change` on the target when you create, batch
  create or update it. For a box or an unlabelled horizontal arrow, give
  one mark from "Change marks" in `guide://canvas`. For a labelled arrow,
  give a list such as `"change": [{"name": "주문 취소", "kind": "NEW"}]`.
  Use each changed operation's full name from line 1 once, without its
  step number. Keep the other operations and contracts in the label.
  The canvas places the badges.
  Update the target with `"change": null` to clear them.
- **Risk**. Set `"risk": "기존 카드 값은 복구할 수 없습니다"` on a box or
  arrow when you create, batch create or update it. Give one nonblank line.
  The canvas places the badge and sentence together. Add `riskDetail` on the
  same target for facts the reader can expand in the current tab, for example
  `"riskDetail": "토큰 발급에 성공하면 카드 번호와 만료일을 지웁니다."`.
  Drawings saved with `export_scene` and snapshots keep the detail. PNG,
  SVG and share links omit the button and detail even when expanded.
  Use `"riskDetail": null` to clear only the
  detail. Changing the sentence clears the old detail unless you supply a new
  one. Use `"risk": null` to clear the badge, sentence and detail together.
  This leaves `change` intact.
- **Legend** — the canvas draws each drawing's legend from the fills its
  frame's `colors` name and the marks the drawing uses, and redraws it after
  every change. Never draw one. A write aimed at a legend element is refused
  and writes nothing; `describe_scene` and the `elements` resource leave the
  legend out. To change the legend, change the marks in the drawing or the
  frame's `colors`.
- **Colors** — `"colors": {"<fill>": "주문"}` on a frame says what each fill
  means in that drawing (`guide://canvas`, "Fills"); `describe_scene` shows
  it. It is refused on any other element and for the ink, the group fill or a
  change or badge color.
- **Diagram reference** — a box that zooms into another diagram carries
  `"link": "?element=<target frame id>"` (see **Diagram references** below).
- **Evidence** — `"evidence": {"tag": "code"|"design"|"log", "path": ..., "quote": ...}`.
  `code` needs both `path` and `quote`. A wrong one refuses the whole write;
  the error says how to fix it (see **Evidence** below).
  A restore, import or duplicate is not refused; its result lists the
  evidence that no longer checks out first, and the same section says what to
  do with it.
- **fontFamily** — a name (`"nunito"`, `"comic shanns"`) or a string number.
  Leave it out for Nunito. On a box or an arrow, `fontFamily` and `fontSize`
  apply to its label.
- **points** — `[[x, y], ...]` tuples and `[{"x":…,"y":…}]` objects both work.
- **Patch updates** — in `apply`, an update entry uses either direct fields
  (`{"id":"a","x":120}`) or a `set` object (`{"id":"a","set":{"x":120}}`),
  never both in one entry.

Send them in the order `guide://canvas` sets out.

## What a write tells you

**Layout problems.** `create_element`, `update_element` and
`batch_create_elements` (`add`, `update`, `apply`) answer with the layout
problems that involve the elements they wrote: boxes that overlap, a label
that does not fit, an element outside its frame, text on top of another
element, an arrow label on something, an arrow through a box or through
text, an arrow the server could not check. Each names element ids you can pass to `update_element`; a
box's label is reported by its box, an arrow's label by its arrow. MCP puts
the list before the result; the CLI returns it as `layoutProblems`. An empty
list does not mean the drawing reads well: look at a screenshot before you
show it.

**A refused write.** The server refuses a write to a drawing the user changed
in the browser after you last read it, and writes nothing — MCP and the CLI
both say so in the error, naming the drawing. A read that counts is one that
shows you whole drawings: `describe_scene` (`describe`), `export_scene`
answered with the scene rather than a file, or the `elements` resource.
`get_element` and `query_elements` do not count, because the user may have
moved another element of that drawing. Your own writes count for what they
wrote. After a refusal, read the drawing again, then redo your change on top
of the user's. `clear_canvas` is never refused, and `restore_snapshot` looks only
at the drawings its snapshot holds: both can remove what the user changed, so
call them only when the user asked.

## Refining what is already there

1. `describe_scene` (`describe`) to find element ids and what is on the canvas.
   It is also the read that lets your next write through. Identify elements by
   id or label text, not by coordinates — coordinates move, and when the user
   moved them, their placement wins.
2. `update_element` (`update`) to change one, or bundle the whole change into
   one `apply` patch. **Bound arrows re-route themselves** when their endpoints
   move or resize; do not delete and recreate them. The one exception: an
   update cannot turn an arrow round or bind it elsewhere. It answers with
   success and the line stays as it was. Delete the arrow, then create it
   again in a second call: one `apply` patch that does both ends with no
   arrow. A deleted arrow can leave its label behind as a loose text; when
   the screenshot shows one, delete that text too.
3. Fix the layout problems the write reports, then `get_canvas_screenshot`
   (`screenshot`) and look at the image.

## Diagram references

A box that zooms into another diagram carries the target in its `link` field
as `?element=<target frame id>`. To navigate, read that value (the `elements`
resource shows it; `describe_scene` does not) and move the viewport to the
frame it names. The reference is by id, not by frame name, so
it survives renaming and copying.

When the user asks to see the inside of something, look for that diagram on
the canvas first: if it is there, move the viewport to it; draw it only when
it is not. If a reference points at a frame that is not on the canvas — a file
saved with only part of the canvas — say so and draw it anew or ask. Do not
substitute a different diagram that happens to have the same name.

## Evidence

Every line and every value you draw carries one evidence tag in its
`evidence` field. Tags are element data, not something drawn: you, the server
and `describe` read them; the user sees only the lines and labels.

- **`code`** — `path`, relative to the project root, and `quote`: code text
  that shows the relationship and appears exactly once in that file (spaces
  and line breaks may differ). The server checks the quote against the file
  as it is now and refuses the whole write when the file or the quote is
  wrong; nothing is created or changed. Then correct the quote — when it
  appears more than once, add the text right next to it — or, if you cannot
  confirm the relationship in code, drop the `code` evidence and mark the line
  as not confirmed, the way `guide://canvas` says. The server checks only that
  the text is there, never whether it proves the relationship; that judgement
  is yours.

  Without `commit` the server reads the file as it is now, uncommitted edits
  included; use that for every drawing of the code as it stands. In a drawing
  of what a change did, add `commit`, a commit hash: the base of the range for
  code the change removed, the head for code it added or changed. The server
  then reads only the file as that commit has it, at the path it had there,
  and stores the full hash. It never falls back to the file as it is now. A
  quote that is not in the named commit, or is there more than once, is
  refused like any other. A commit that is not in the clone is refused as one
  that cannot be checked: fetch it, or drop the `code` evidence, mark the line
  as not confirmed and say in chat what you could not check. A branch, a tag
  or `HEAD` is not accepted, because it moves. For a removed call, quote the
  call itself, not a comment about it, with enough of the lines around it to
  be that call alone; the same call may live on elsewhere in the file for
  another purpose.
- **`design`** — agreed or under discussion, not in the code yet: a migration
  plan, a contract being negotiated, a change proposal. Not checked. Tagged
  `code`, such a line is refused, because the code is not there yet. A
  relationship you expect in the code but cannot find is not confirmed, not
  `design`.
- **`log`** — an actual recorded occurrence, as in an incident timeline. Not
  checked.

**What proves what.** A build file, a module declaration or a directory
convention proves *depends on* and nothing more. "Calls", "subscribes to" and
"handles the failure of" are confirmed only by the calling, subscribing or
handling line of code. A dependency inferred from imports alone is not
confirmed.

**After a restore, import or duplicate.** The result opens with the elements
whose evidence no longer checks out. For each one without a `commit`, search
the project for the same code. Found — elsewhere, or now in more than one
place — correct `path` and `quote` so they point at one place, and tell the
user what changed. Not found — ask the user whether that relationship is gone
from the code before you change the line. Evidence with a `commit` says what
that version had, so do not point it at the code as it is now: when its
commit cannot be checked, tell the user which lines that leaves unchecked and
leave them as saved.

## CLI fallback

Only for the `npx skills add` install, where no MCP server was registered.

Call the shim as `scripts/archdraw <command>`; it finds its own folder, so any
working directory works. The shim fetches the server by itself on first use —
there is no separate install step.

When you first draw, run `session start --project <path>` with the absolute path
of the project you are working in. The path is required: guessing the project
from a working directory can be wrong without any error. The result gives the
session key, the URL and the project root (the git root at or above the path).
Tell the user the URL and ask them to open it in a browser once; the tab title
shows the key. If `otherSessionsInProject` is not empty, tell the user in one
line and carry on with the new session.

Pass `--session <key>` on every later canvas command. There is no default
session: without the flag the command draws nothing and lists the live canvas
sessions instead. If you lose the key (for example after the conversation is
compacted), run `session list` and pick the canvas sessions whose project root
is this project — one means go back to it, several mean ask the user which,
reading the key from the browser tab title.

Run `scripts/archdraw guide` before you draw the first elements of a
conversation. It prints the drawing spec — the text MCP hosts read as
`guide://canvas` — and it needs no canvas session.

Before the **first** command of a conversation, tell the user in one line, in their
language, that the canvas server is starting and that it may take a while if
this is the first run on this machine, because the server is downloaded then.
Then run the command.

```bash
scripts/archdraw session start --project /path/to/project
echo '[{"type":"rectangle","x":100,"y":100,"text":"Order API"}]' | scripts/archdraw add --session <key>
scripts/archdraw screenshot --session <key>
```

PNG screenshots land in the OS temp folder unless `--out` is given.

Exit codes: 0 ok, 1 error, 2 usage, 3 canvas unreachable, 4 browser tab
required.

## When a call fails

- **No canvas session attached (MCP) or canvas unreachable (CLI exit 3).** The
  canvas session ended or its server stopped. Nothing restarts it by itself:
  a new server gets a new URL, and the user's tab would stay on the old one.
  Start a new canvas session (`session_start`, or
  `session start --project <path>`) and give the user the new URL.
- **Missing `--session` (CLI exit 2).** The error lists the live canvas
  sessions with their project roots; pass the key of yours.
- **Browser tab required (exit 4).** Screenshots, image export, viewport moves
  and Mermaid conversion all render in the frontend. Ask the user to open the
  canvas URL, then retry.
- **The user changed the drawing (refused write).** See "A refused write"
  above: read it again, then redo the change.
- **A write to a legend element was refused.** Change the drawing's marks
  instead.
- **Elements not visible.** Check `describe` — they may be off screen. Move the
  camera with `set_viewport` (`scrollToContent`, or `scrollToElementIds` with
  an optional zoom factor).
- **An arrow did not connect.** Verify the ids: `startElementId` and
  `endElementId` must match elements that exist.
