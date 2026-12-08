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

- Draw it as the **Flow and branch** entry under "Notation per diagram kind"
  in `guide://canvas` says: steps, branches and their exits, the start and
  the ends, and lanes when two or more actors take part.
- A retry loop says how many times, how far apart, and where it goes after
  the last try.
- When the user asks whether tests cover it, mark the untested branches the
  way the guide's "Marks" section says — only for implemented behaviour.

## Limits

About twelve steps and four branches. Past that, split at a step that ends
one stage into drawings side by side.

## Example drawing

```
What happens to a payment request?

● ─▶ (validate card) ─▶ <PG approves?> ─yes─▶ (mark paid) ─▶ ◉
                             │ no
                             ▼
                        <retries left?> ─yes, after 30 s─▶ back to <PG approves?>
                             │ no
                             ▼
                        (cancel order) ─▶ ◉
```
