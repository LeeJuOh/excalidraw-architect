# Comparing alternatives

Read this when the user asks to compare design options, or wants to see how
one behaviour differs by condition (normal, a failure, a timeout).

The user picks. The drawings are what they pick from, so each one shows the
same things in the same places and only the difference stands out.

## One drawing per option

- Draw one drawing per option, in one row, left to right, in the order the
  user named them, tops level. Every option is the same diagram kind.
- Name each drawing by the question and the option: "How does the canvas
  sync? A: overwrite the scene".
- Give all the options one grid. An element that several options share takes
  the same (column, row) cell in each, with the same name and the same size.
  An element only one option has takes a cell the others leave empty. Do not
  close the gap: the empty cell is how the eye finds the difference.
- Draw the whole of each option, the shared parts too. A drawing that shows
  only what differs cannot be read alone.
- Give the elements of each drawing their own ids, for example with the
  option as a prefix. An id used again takes the element out of the earlier
  drawing ([canvas-ops.md](canvas-ops.md), "Element format").

## What each option changes

- Each drawing marks what its option adds to, changes in and removes from the
  code as it is now, with the change marks in `guide://canvas/changes`. An option
  that is not in the code yet is also marked the way the guide marks such a
  design.
- An option that keeps the code as it is has no change marks. Say in its
  gist that it is the code today.
- A line an option adds or changes is not in the code as drawn. Give it the
  evidence tag for a design, not for code ([canvas-ops.md](canvas-ops.md),
  "Evidence").
- Use no color, weight or badge to show how the options differ from each
  other. Color keeps the meanings `guide://canvas/common` gives it.

## Gist, gains and losses

- The gist of each drawing says how this option differs from the others, in
  one sentence.
- Below each drawing, inside its frame, write two lines of text: what the
  option gains, and what it loses. One line each, each a fact the drawing or
  the code shows. `guide://canvas/common` says where they go ("Placing a new
  diagram").
- Keep your recommendation off the canvas. Say it in chat, with the reason,
  after the drawings are there.

## One behaviour under different conditions

When the behaviour changes with the condition, draw the same drawing once per
condition, on one grid as above, and name each by its condition: "What
happens to the order? Payment times out". These carry no gain and loss lines:
they are one design, not a choice.
