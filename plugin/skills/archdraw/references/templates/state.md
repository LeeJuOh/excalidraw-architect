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

UML notation. An arrow is a transition.

- A state is a rounded box (`roundness: { "type": 3 }`) whose second line is
  the stored value (`status = 'PAID'`). Read the states from that value, not
  from method names.
- The start is a filled dot. An end is a filled dot in a ring. A state with no
  way out leads to an end.
- A transition that can happen from any state is one line under the diagram.
- One drawing is one thing's states: one entity, one job, one connection.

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
