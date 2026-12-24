# Saving

Read this when the user asks to save, restore, keep, delete or export a
drawing, takes a snapshot, or says they are done.

**Explanation drawings and kept drawings.** A drawing is an explanation by
default: just what the question needs, not saved. Accuracy is the same as for
a kept drawing — only the scope and the polish shrink, so prefer the
arrangement that makes the point over the one that looks tidy. A drawing is
kept — standard shapes, even placement, an export to the path the user named
— only because the user said so ("tidy this up", "save this"). Never ask
whether to keep one; the save-state line is what you say instead. Only a kept
drawing gets `align_elements` (`arrange align`). When a before and after pair
is the point, take a snapshot before the change, then draw the after beside
it.

**Scope.** "Save this" saves the whole canvas — every diagram, with its
arrangement — as one `.excalidraw` file. "Save just the order diagram" saves
that one. Do not re-ask about scope each time; ask only when the named target
is ambiguous.

**Path and file name.** There is no fixed output folder.

- The user gave both: use both, exactly. Do not translate a file name they
  chose.
- Only a path: choose an English file name from what the diagram shows.
- Only a file name: choose the folder by looking at where this project already
  keeps its documents.
- Neither: choose both the same way, save without asking to confirm, and then
  tell the user the full path including the file name.

Report the path the save actually returned. If a file of that name is already
there, the server refuses it — pass that refusal on rather than overwriting or
appending a suffix, and do not report a failed save as a success.

**Unconfirmed values do not block a save.** If required elements are still
*not confirmed* when the user says "save this", save immediately, keep the
marks, and tell them which items are unconfirmed. Never make
filling a value a precondition for saving.

**An image of one drawing.** For a PR or a document, export only that
drawing: `export_to_image` with `frame` set to the drawing's name or id
(`screenshot --frame <name-or-id> --out <file>`). The image is the drawing's
own area, legend included, without the frame's outline or name. It needs an
open browser tab. The path rules above apply; an existing file is refused
unless the user asks to overwrite it.

**Snapshots** are kept on disk with no TTL: say that a snapshot survives the
server stopping and restarting and does not expire. If the user does not name
one, build the name from the creation time in UTC to the second plus an English
name for what the canvas shows — `YYYY-MM-DD_HHmmssZ_<english-name>`, for
example `2026-09-16_053012Z_order-flow`. A name the user gave is used as is.
Report the actual name and the full path the save returned; a collision on the
same second and name is a refusal, not a success.

**Restore a snapshot** only on request. `restore_snapshot` replaces the whole
canvas. See [canvas operations](canvas-ops.md) for the CLI
command and how to handle evidence that no longer matches the code.

**Ask once, only right before a drawing would be lost.** "Not saved" means any
state other than saved: unsaved, modified since save, or file missing.

- The user asks to delete a drawing: if it is not saved, ask once whether to
  save it first. If it is saved, delete it without asking.
- The user says they are done: if some drawing is not saved, ask once whether
  to save, then call `session_end` (`session end <key>`).
- The user asks to end a canvas session you are not attached to: you cannot
  see its screenshot, so read `unsaved` and `modified` for that key in
  `session_list` (`session list`). If either is above 0, or is `null` (the
  server cannot count), ask once before ending it.

`session_end` with a key ends a canvas session other than yours. Do that only
when the user asks for that session — another conversation may be drawing on
it. A canvas session also ends by itself 30 minutes after the last attached
conversation and the last open browser tab are gone, and its unsaved drawings
go with it.
