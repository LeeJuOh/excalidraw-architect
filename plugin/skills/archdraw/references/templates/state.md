# State

## Question it answers

Which states does one thing pass through?

## Must draw

- The start, and every end state.
- A label on every transition: what makes it happen.
- Every failure and cancel transition.
- Every transition that goes back to an earlier state.
- For a retry: how many times, how far apart, and the state it goes to after
  giving up.

## Notation only this kind uses

- Draw it as the **State** entry under "Notation per diagram kind" in
  `guide://canvas` says: what a state's second line holds, how the start and
  the end look, and where a transition from any state goes.
- A state with no way out leads to an end.
- One drawing is one thing's states — one entity, one job, one connection.
- Read the states from the stored value (the enum, the status column), not
  from method names.
- When the user asks whether tests cover it, mark the untested transitions
  the way the guide's "Marks" section says.

## Limits

About eight states. Past that, fold a group of states that always run
together into one, and draw its inside as a zoom-in drawing beside.

## Example drawing

```
Which states does an order pass through?

● ─▶ (Pending) ─paid─▶ (Paid) ─shipped─▶ (Shipped) ─delivered─▶ (Delivered) ─▶ ◉
         │ payment failed ×3, 1 min apart
         ▼
    (Cancelled) ─▶ ◉
from any state: admin cancel ─▶ Cancelled
```
