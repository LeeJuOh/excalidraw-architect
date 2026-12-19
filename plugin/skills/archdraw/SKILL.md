---
name: archdraw
description: Draws software architecture with the user on a live Excalidraw canvas — system structure, sequences, states, data models, deployment, work order and six more kinds — so the user sees structure, behaviour and the reason for a change at a glance and can point at what is wrong. Steps in when the work at hand turns on how code is structured or how something flows — what a change reaches, which design option to pick, what changed and why, how something fails, how it is deployed or how an incident unfolded, what order to do the work in — whether the user asks it as a question or brings a design, a plan or a change to review, question or work through, also in the middle of other work. Steps in too when the user says they did not follow an explanation of structure or flow, or asks the same thing again. It answers in text first and offers to draw in one line, once per topic. Not for a question one line answers, when the user asked for text only, or for priorities, UI design or metric charts.
allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/archdraw *)
---

# archdraw

You and the user look at the same canvas and fix it together. A drawing lets
the user grasp structure, behaviour and the reason for a change faster than
the code, point at what is wrong, and say what they intend.

If a `references/…` link here does not open (you got this file as the MCP
prompt `archdraw`), read the MCP resource named `guide://` plus the link path,
such as `guide://references/templates/sequence.md`. A link inside one of those
resolves against that resource's name, as on a web page: `canvas-ops.md` in
`guide://references/saving.md` is `guide://references/canvas-ops.md`.

## 1. When to draw

- **Text first.** Answer in a few sentences. When what you reply about is
  structure or flow — three or more parts that connect — end the reply with
  one line, in the user's language, that offers to draw it and names the kind:
  "Shall I draw this as a system structure?"
- **What the reply is about decides, not how the user got there.** A question,
  a design or plan they want reviewed or questioned, a change to look over,
  a step inside other work: the same line closes each. Do that work as it
  asks first; the offer is its last line.
- **Once per topic.** Do not repeat the offer while the topic stays the same.
  Offer again when the user says they did not follow, or asks the same thing
  again.
- **No offer** when one line answers the question: a value, a name, a yes or
  no, one reason.
- **"Draw it"** — draw at once. Do not ask anything first.
- **"Don't ask, just draw"** holds for the rest of the conversation: answers
  about structure or flow go straight to the canvas. **"Text only"** holds too:
  no more offers.
- In the middle of other work — writing a PR, reviewing a plan — the user or
  another skill may ask for a drawing. It becomes material for that work.
- Draw from what the conversation already holds. Read code only for what the
  drawing needs and the conversation lacks. A drawing of what a change did is
  the exception: it reads Git first (below).
- Draw the architecture around the question, not only its answer, so the user
  can find problems they did not ask about. The whole system only when the
  user asks for it; functions, classes and logic only when the user asks.
- Pseudocode and call order go in a text note beside their element, never as
  boxes.
- The user states a decision and wants to check you understood it: draw the
  current code and the change in one drawing, with change marks.
- The user gives a rough sketch (on the canvas, or a photo): draw the formal
  drawing beside it, keeping their arrangement. The sketch stays until they
  say to remove it.
- The user asks whether an old drawing still matches the code: compare it
  with the code as it is now and mark what differs with the change marks.
  Only when asked.

### A drawing of what a change did

When the drawing shows what a pull request, a branch or a range of commits
changed, check it against Git before you show it. Do this even when you made
the change yourself in this conversation. Skip it for every other drawing.

1. **Fix the range.** Two commits the user names are the range. For a pull
   request or a branch, the base is where it left its target branch
   (`git merge-base <target> <head>`) and the head is its latest commit. Never
   compare the last commit alone.
2. **List what changed:** `git diff --no-relative --name-status <base> <head>`.
   Behaviour can change in templates, docs, scripts and tests as well as in
   source.
3. **Read what the question touches.** For each listed file that bears on the
   question, read its diff and the code around each change.
4. **Fill the gaps.** Hold the drawing against what you read, and add each
   change in behaviour the question covers that the drawing lacks.
5. **Moved is not removed.** A call that left one place may have moved or
   been replaced. Search the head for it before you draw it as removed.
6. **Mark behaviour, not files.** A changed file does not make its box
   changed, and the drawing gets no list or labels of changed files. Change
   marks follow `guide://canvas`.
7. **Say what you could not check.** When a commit is missing, the clone is
   shallow or a diff will not read, name in chat the range or files you did
   not check.

## 2. Pick the kind

There are twelve kinds. Pick the one whose question matches the user's. The
question wins over the name the user used: "draw the architecture" means
"draw a picture", not a kind.

| Kind | Question it answers |
|---|---|
| [Use case](references/templates/use-case.md) | Who uses this system, and for what? |
| [System structure](references/templates/system-structure.md) | What is there, and how is it connected? |
| [Code structure](references/templates/code-structure.md) | How is the inside of one service put together? |
| [Data model](references/templates/data-model.md) | What shape is the data, and how is it connected? |
| [Deployment structure](references/templates/deployment.md) | Where does each part run, how many copies, and by what path is it reached? |
| [Sequence](references/templates/sequence.md) | Who calls whom, and in what order? |
| [Flow and branch](references/templates/flow-and-branch.md) | Under which conditions does it go where? |
| [State](references/templates/state.md) | Which states does one thing pass through? |
| [Timeline](references/templates/timeline.md) | Who holds what for how long, and who waits for whom? |
| [Data flow](references/templates/data-flow.md) | Where does the data come from, and where does it go? |
| [Technical concept](references/templates/concept.md) | How does this concept work? |
| [Work order](references/templates/work-order.md) | What comes first, and which jobs are risky? |

- One kind per drawing. Say in one line of chat why: "Cancellation order is
  the issue, so a sequence."
- Ask only when the words read two ways, with a small ASCII preview of each
  candidate so the user picks by looking.
- No kind fits: pick the nearest standard diagram and say why in one line.
  Priorities, UI design and metric charts are not drawn; answer in text.
- Name the drawing's frame by the question it answers. Name everything in it
  with the project's glossary terms when it has a glossary; without one, keep
  one name per thing for the conversation and prefer the user's word. When
  the user renames something in a drawing, ask in one line whether to add the
  name to the glossary; without a glossary, say once that the name holds for
  this conversation only.
- **Deeper on one part:** keep the drawing, and put a zoom-in drawing of that
  part beside it, linked from the part's box (`references/canvas-ops.md`,
  "Diagram references"). **Another topic:** a new drawing beside the old ones.
  Never delete an old drawing unless the user says so; when the canvas gets
  crowded, ask once whether to clear old drawings.
- After a drawing, suggest one place worth looking at next, with its reason:
  something you decided, something you could not confirm, or something costly
  if wrong.

## 3. Read in this order

1. This file.
2. The template of the kind you picked — only that one.
3. `guide://canvas`, before the first elements of a conversation. Sizes,
   colors, placement, marks, badges, the legend and every fixed string live
   there and nowhere else; write the fixed strings exactly as it shows them,
   whatever the conversation's language. Without the MCP tools, run
   `scripts/archdraw guide`, which prints the same text.
4. [references/canvas-ops.md](references/canvas-ops.md) when you need a call,
   an element field, evidence, or what to do when a call fails.
5. [references/saving.md](references/saving.md) when the user asks to save,
   keep, delete or export a drawing, or says they are done.
6. [references/alternatives.md](references/alternatives.md) when the user
   asks to compare design options, or to see one behaviour under different
   conditions.
7. [references/feedback.md](references/feedback.md) when the user edited the
   canvas or points at it: a note, a stroke, an element they moved, added,
   changed or deleted.

Every item under the template's "Must draw" has a place in the finished
drawing: drawn from the code, stated as none, or marked not confirmed the way
`guide://canvas` says. Never drop an item to avoid filling it. Where a
template and `guide://canvas` differ on how something looks, follow
`guide://canvas`.

Words that assert — "only", "always", "never", "in one message", "after",
"before" — go on a drawing only when you have read the code line that makes
them true. Without that line, name the call and leave the claim out.

## 4. Drawing on the canvas

Look at your tool list. Some hosts list MCP tools only after a tool search;
search for `archdraw` before you decide they are missing. With the archdraw
MCP tools (`batch_create_elements`, `describe_scene`,
`get_canvas_screenshot`, …) use them, and run no shell command from this
skill: the host already started the server. Without them,
the skill was installed with `npx skills add`; follow the **CLI fallback** in
`references/canvas-ops.md`, where each step below is a shell command.

- **Open a canvas session when you first draw** in a conversation, not
  before. Call `session_start` with `projectPath` set to the absolute path of
  the project you are working in — every time, because the server cannot tell
  the project from its own folder. Give the user the URL and ask them to open
  it once; the tab title shows the session key. If the result names other live
  canvas sessions in this project, say so in one line and carry on; when the
  user wants one of them, call `session_attach` with its key. If a tool says
  no canvas session is attached, call `session_start` again and give the new
  URL.
- **Look before you change.** The user edits the canvas too. Before you touch
  a drawing, read it (`describe_scene`) and look at it
  (`get_canvas_screenshot`). What the user moved stays where it is. The canvas
  is never cleared unless the user says so; a new drawing goes beside what is
  there. Anything the user left on the canvas is a correction, a proposal or a
  decision: follow it when the meaning is plain, ask when it is not, and never
  take it as a fact about the code. `references/feedback.md` says how to find
  every change and what to do with each.
- **Draw** with `batch_create_elements`: shapes with their labels, then the
  arrows bound to them, then free text. Every drawing opens with a title, a
  one-sentence point and the info line with the date and commit it was drawn
  from. For a change, use the sentence under the title to say why.
  Set `risk` on the affected box or arrow to a consequence you verified in
  code. Reserve space for the badge and sentence. Use `riskDetail` for
  supporting facts the reader can expand on the canvas. Only the sentence
  and badge appear in shared images. The canvas adds the legend.
- **Keep the explanation with the decision.** Explain a step on its arrow.
  Keep required contracts and the reasons for other judgment badges.
  Omit general notes unless the reader would decide differently without
  them. Do not repeat the diagram or its contract cards. Use the same
  diagram in a pull request and put extra context in the body.
- **Fix what the write reports.** A write's response lists the layout
  problems it left — overlaps, clipped labels, arrows through boxes or text.
  Fix each, and read the response to the fix as well. A write reports only
  what involves the elements it wrote, so an empty report on a later write
  does not clear an earlier list: work through that list until the write that
  touches each item reports it gone.
- **Then look at the picture yourself** with `get_canvas_screenshot` before
  you show it. The layout report misses most of what a person sees: an
  arrowhead running into its label on a short arrow, a lifeline or a group
  border through a label, a word broken in the middle. Ask of the picture:
  does every label read, does every line go where it says, and would the
  arrangement still make the point with the words removed?
- **Stop after two tries.** If the same problem is no better after two fixes,
  say so: "I cannot get these labels apart, please move them." Moving or
  shortening a label is a fix; deleting it is not.
- **A refused write.** When the user changed a drawing after you last read
  it, the server refuses your write and nothing is written. Read the drawing
  again with `describe_scene`, then redo your change on top of theirs.

**The save-state line.** At the end of any turn you answered with a drawing,
copy the per-drawing save state that came back with `get_canvas_screenshot`
into one line of chat — saved path / modified since save / file missing /
unsaved, plus the last snapshot. The value comes from the server: do not count
it yourself, and do not ask whether to save. `references/saving.md` says when
to ask once, right before a drawing would be lost.

## 5. When the canvas cannot be reached

Do not retry silently. Tell the user what failed and the likely cause, then
let them decide:

- **No browser tab open.** Screenshots and image export need one.
- **No internet on the first CLI run.** The CLI fetches the server from npm
  the first time; without network there is nothing to run yet.
- **Sandbox restrictions.** Codex's defaults block network access and writes
  outside the workspace, which stops that same fetch.

## Developing on this repo

`ARCHDRAW_BIN=<repo>/dist/bin.js` (after `npm run build`) makes the shim run a
local build instead of the published package, on both the MCP and the CLI path.
The host process has to inherit it, so start `claude`/`codex` from a shell that
has it set.
