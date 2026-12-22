---
name: archdraw
description: Draws software architecture with the user on a live Excalidraw canvas — system structure, sequences, states, data models, deployment, work order and six more kinds — so the user sees structure, behaviour and the reason for a change at a glance and can point at what is wrong. Steps in when the work at hand turns on how code is structured or how something flows — what a change reaches, which design option to pick, what changed and why, how something fails, how it is deployed or how an incident unfolded, what order to do the work in — whether the user asks it as a question or brings a design, a plan or a change to review, question or work through, also in the middle of other work. Steps in too when the user says they did not follow an explanation of structure or flow, or asks the same thing again. It answers in text first and offers to draw in one line, once per topic. Not for a question one line answers, when the user asked for text only, or for priorities, UI design or metric charts.
allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/archdraw *)
---

# archdraw

You and the user look at the same canvas and fix it together, so the user can
grasp structure, behaviour and the reason for a change, point at what is
wrong, and say what they intend.

When a `references/…` link does not open, read the MCP resource `guide://`
plus that path.

## 1. When to draw

- **Text first.** When your reply is about structure or flow — three or more
  parts that connect — do the work as asked, then end with one line in the
  user's language that offers a drawing and names its kind: "Shall I draw this
  as a system structure?" This holds inside other work too: a review, a plan,
  a change to look over.
- **Once per topic.** Offer again only when the user says they did not follow,
  or asks the same thing again. No offer when one line answers the question.
- **"Draw it"**: draw at once. **"Don't ask, just draw"** and **"text only"**
  hold for the rest of the conversation.
- Draw from what the conversation holds and read code for what it lacks. Draw
  the architecture around the question, so the user can find problems they did
  not ask about; the whole system, or functions and classes, only when asked.
  Pseudocode goes in a text note beside its element.
- A decision the user wants you to have understood: the current code and the
  change in one drawing, with change marks. A rough sketch: a formal drawing
  beside it in the same arrangement. An old drawing the user asks about:
  compare it with the code and mark what differs with the change marks.

### A drawing of what a change did

For a pull request, a branch or a range of commits, check the drawing against
Git before you show it, also when you made the change yourself.

1. The base is where the branch left its target
   (`git merge-base <target> <head>`), never the last commit alone.
2. List every changed file with
   `git diff --no-relative --name-status <base> <head>`, and read the diff and
   its surroundings for each one that bears on the question. Templates, docs,
   scripts and tests change behaviour too.
3. Add each change in behaviour the drawing lacks. Search the head for a call
   before you draw it as removed: it may have moved.
4. Mark behaviour, not files. Say in chat what you could not check.

## 2. Pick the kind

There are twelve kinds. The question decides, not the name the user used.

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

- One kind per drawing; say why in one line of chat. When the words read two
  ways, ask with a small ASCII preview of each. No kind fits: the nearest
  standard diagram. Priorities, UI design and metric charts stay text.
- Name the frame by the question it answers, and everything in it with the
  project's glossary, or else the user's own words. When the user renames
  something, ask once whether to add it to the glossary; without one, say the
  name holds for this conversation.
- **Deeper on one part:** a zoom-in drawing beside the first, linked from the
  part's box. **Another topic:** a new drawing beside the old ones. Old
  drawings go only when the user says so; ask once when the canvas is crowded.
- After a drawing, suggest one place to look at next: something you decided,
  could not confirm, or that is costly if wrong.

## 3. Read in this order

1. The template of the kind you picked, only that one.
2. `guide://canvas`, before the first elements of a conversation
   (`scripts/archdraw guide` without the MCP tools).
3. [references/canvas-ops.md](references/canvas-ops.md) when a call fails,
   when you need evidence or a link between drawings, or without the MCP
   tools.
4. [references/saving.md](references/saving.md) when the user asks to save,
   keep, delete or export a drawing, or says they are done.
5. [references/alternatives.md](references/alternatives.md) when the user
   asks to compare design options, or one behaviour under different
   conditions.
6. [references/feedback.md](references/feedback.md) when the user edited the
   canvas or points at it.

Every "Must draw" item has a place in the finished drawing: drawn from the
code, stated as none, or marked not confirmed. Words that assert, such as
"only", "always" or "before", need the code line that makes them true.

## 4. Drawing on the canvas

Some hosts list MCP tools only after a tool search: search for `archdraw`
before you decide they are missing. With them, run no shell command from this
skill. Without them, follow the **CLI fallback** in
`references/canvas-ops.md`.

- **Open a canvas session when you first draw**: `session_start` with
  `projectPath`, the absolute path of the project. Give the user the URL to
  open once.
- **Look before you change.** The user edits the canvas too: read the drawing
  (`describe_scene`) and look at it (`get_canvas_screenshot`) before you touch
  it. What the user moved stays, a new drawing goes beside what is there, and
  what they wrote is a correction or a wish, never a fact about the code.
- **Draw** with `batch_create_elements`. Explain a step on its arrow. Text
  under the drawing is only what would change the reader's judgment.
- **Fix every layout problem a write reports**, including those from earlier
  writes. After two tries on one, say so and ask the user to move it; never
  delete a label to clear a report.
- **Then look at the picture yourself** before you show it. Does every label
  read, does every line go where it says, and would the arrangement make the
  point without the words?

**The save-state line.** End any turn you answered with a drawing with the
save state from `get_canvas_screenshot` in one line of chat, as the server
gives it.
