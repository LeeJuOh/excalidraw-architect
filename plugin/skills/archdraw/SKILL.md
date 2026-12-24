---
name: archdraw
description: Draws software architecture with the user on a live Excalidraw canvas — system structure, sequences, states, data models, deployment, work order and six more kinds — so the user sees structure, behaviour and the reason for a change at a glance and can point at what is wrong. Steps in when the work at hand turns on how code is structured or how something flows — what a change reaches, which design option to pick, what changed and why, how something fails, how it is deployed or how an incident unfolded, what order to do the work in — whether the user asks it as a question or brings a design, a plan or a change to review, question or work through, also in the middle of other work. Steps in too when the user says they did not follow an explanation of structure or flow, or asks the same thing again. It answers in text first and offers to draw in one line, once per topic. Not for a question one line answers, when the user asked for text only, or for priorities, UI design or metric charts.
allowed-tools: Bash(${CLAUDE_SKILL_DIR}/scripts/archdraw *)
---

# archdraw

Draw with the user on one canvas so they can see how the system works,
why it changed and where to correct you.

When a `references/…` link does not open, read the MCP resource `guide://`
plus that path.

## 1. When to draw

- **Text first.** If your answer explains how three or more parts connect
  or interact, finish the task, then offer a drawing. Name the kind in one
  line in the user's language. This includes reviews and plans.
- **Once per topic.** Offer again only when the user says they did not follow,
  or asks the same thing again. No offer when one line answers the question.
- **"Draw it"**: draw at once. **"Don't ask, just draw"** and **"text only"**
  hold for the rest of the conversation.
- Use the conversation and read code to fill gaps. Show the surrounding
  architecture. Show the whole system or individual functions and classes
  only on request. Put pseudocode beside its element.
- To confirm a decision, mark changes on one drawing of the current code.
  Redraw a sketch beside it in the same arrangement. For an old drawing,
  compare it with the code and mark the differences.

## 2. Pick the kind

Choose among twelve kinds by the question, even if the user names another.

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
- Put a new topic or a closer view beside the original. Link a closer view
  from its box. Remove drawings only on request. Ask once if space runs out.
- After a drawing, suggest one place to look at next: something you decided,
  could not confirm, or that is costly if wrong.

## 3. Read in this order

1. Read the template for the chosen kind. Skip the other templates.
2. Read `guide://canvas/common` once per conversation. For each drawing,
   add the sections it calls for, including both when needed. Without MCP
   use `scripts/archdraw guide common`.
   Older servers provide the full `guide://canvas` or `scripts/archdraw guide`.
3. [references/changes.md](references/changes.md) when drawing a pull request,
   branch or commit range. Check the drawing against Git before showing it.
4. [references/canvas-ops.md](references/canvas-ops.md) when a call fails,
   you need evidence or links between drawings, or MCP tools are absent.
5. [references/saving.md](references/saving.md) when the user asks to save,
   restore, keep, delete or export a drawing, or says they are done.
6. [references/alternatives.md](references/alternatives.md) when comparing
   designs or one behaviour under different conditions.
7. [references/feedback.md](references/feedback.md) when the user edited the
   canvas or points at it.

Every "Must draw" item has a place in the finished drawing: drawn from the
code, stated as none, or marked not confirmed. Words that assert, such as
"only", "always" or "before", need the code line that makes them true.

## 4. Drawing on the canvas

Search for `archdraw` tools first. Use MCP for canvas operations when
available. Otherwise follow **CLI fallback** in `references/canvas-ops.md`.

- **Open a canvas session when you first draw**: `session_start` with
  `projectPath`, the absolute path of the project. Give the user the URL to
  open once.
- **Before editing**, call `describe_scene` and inspect `get_canvas_screenshot`.
  Preserve the user's placement. Treat their text as a correction or request.
  Check claims against the code.
- **Draw** with `batch_create_elements`. Explain a step on its arrow. Text
  under the drawing is only what would change the reader's judgment.
- **Fix every layout problem a write reports**, including those from earlier
  writes. After two tries on one, say so and ask the user to move it; never
  delete a label to clear a report.
- **Inspect the final screenshot.** Check each label and connection. Can the
  user find the answer in the drawing alone?

**The save-state line.** End any turn you answered with a drawing with the
save state from `get_canvas_screenshot` in one line of chat, as the server
gives it.
