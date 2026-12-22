# Flow and branch

## Question it answers

Under which conditions does it go where?

## Must draw

- What starts the flow.
- Every end.
- Every exit of every branch, with its condition.
- Where a failure goes.
- Every step where a person has to act or approve before the flow goes on.

## Notation only this kind uses

UML activity notation. An arrow leads to the next step.

- A step is a rounded box (`roundness: { "type": 3 }`). A branch is a diamond
  with a question short enough for one line (`PG 승인?`) and a condition on
  each of at most three exits.
- The start is a filled dot. An end is a filled dot in a ring.
- Two or more actors get lanes.
- A retry loop says how many times, how far apart, and where it goes after
  the last try.

## Limits

About twelve steps and four branches. Past that, split at a step that ends
one stage into drawings side by side.

## Example drawing

```
What happens to a payment request?

● ─▶ (validate card) ─▶ <approved?> ─yes─▶ (mark paid) ─▶ ◉
                             │ no
                             ▼
                        <retries left?> ─yes, after 30 s─▶ back to <approved?>
                             │ no
                             ▼
                        (cancel order) ─▶ ◉
```
