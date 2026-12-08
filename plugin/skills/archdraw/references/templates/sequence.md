# Sequence

## Question it answers

Who calls whom, and in what order?

## Must draw

- The side that starts the flow.
- Every call that leaves our system.
- Every write that changes stored state, saying which data it writes.
- Every place where the work is handed on without waiting for a reply.
- The case the user asked about — the failure, the branch or the retry they
  named.

## Notation only this kind uses

- Draw it as the **Sequence** entry under "Notation per diagram kind" in
  `guide://canvas` says: how the three kinds of message look, which responses
  to draw, and how a branch or a loop is framed.
- When the user asks how it behaves, number the messages (guide, "Step
  numbers"). What explains one message goes on its label. The notes under a
  sequence hold only what belongs to no single message, such as where a
  transaction begins and ends.
- Start at the entry point. When a change is under discussion, keep the
  existing steps from the entry point up to the one before the change.
- Do not stop at the HTTP response: carry on through the asynchronous work
  that follows it.
- Replace a stretch the question does not need with `…`, so the reader sees
  that something was left out.
- Never a function-level call tree. Pseudocode goes in a note beside the
  participant.

## Limits

About six participants and twelve messages. Past that, split by phase into
drawings side by side, each starting where the last one stopped.

## Example drawing

```
How does checkout charge the card?

Customer      Order API       Payment API        PG          paid queue
   │ 1. checkout │                │               │               │
   │────────────▶│ 2. charge      │               │               │
   │             │───────────────▶│ 3. approve    │               │
   │             │                │──────────────▶│               │
   │             │                │ return · approved             │
   │             │                │◁- - - - - - - │               │
   │             │                │ 4. publish                    │
   │             │                │ async · payment.paid          │
   │             │                │──────────────────────────────>│
   │ return · 201│                │               │               │
   │◁- - - - - - │                │               │               │
notes: 2 and the order write share one transaction.
```
