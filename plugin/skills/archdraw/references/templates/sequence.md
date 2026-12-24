# Sequence

## Question it answers

Who calls whom, and in what order?

## Must draw

- The side that starts the flow.
- The job each participant does in this system, on its second line.
- Every call that leaves our system.
- Every write that changes stored state, saying which data it writes.
- Every place where the work is handed on without waiting for a reply.
- Every table and topic a message reads, writes or publishes, by number on
  the message and by card under the drawing.
- The case the user asked about — the failure, the branch or the retry they
  named.

## Notation only this kind uses

Use UML notation. Keep the arrowhead and line style when highlighting a path.

- A participant stands at the top of its lifeline in the shape of its kind,
  with the two lines of any box. Every call to it uses that one lifeline, a
  thin gray line. Nothing binds to a line, so messages are unbound
  horizontal arrows, each in its own time slot.
- A call the sender waits on: solid, filled arrowhead
  (`endArrowhead: "triangle"`).
- An asynchronous message: solid, open arrowhead, and `async` before its
  contract on line 2: `async · ② payment.paid`. When that does not fit, or a
  delivery property follows `async`, the number and the name go together on
  line 3.
- A response: dashed, open arrowhead, `return · 200 paymentId`. Draw only the
  last one back to the starter, one that causes a failure or a branch, and
  one that returns a value a later step uses.
- A branch or a loop is an unfilled frame around its messages with `opt`,
  `alt` or `loop` and the condition, inside its top-left corner
  (`opt [결제가 실패하면]`, `loop [최대 3회, 2초 간격]`). Each later section
  of an `alt` starts under a dashed divider with its own condition. Draw the
  frame as a closed `line` of five points. No activation bars.
- When the user asks how it behaves, number the messages. A note under the
  sequence holds only what belongs to no single message, such as where a
  transaction begins and ends.
- Start at the entry point, carry on past the HTTP response through the
  asynchronous work, and say who triggers each step that starts by itself.
  Replace a stretch the question does not need with `…`.
- A function inside a participant is a message to itself, never a participant.

## Limits

About six participants and twelve messages. Past that, split by phase into
drawings side by side, each starting where the last one stopped.

## Example drawing

```
How does checkout charge the card?

 Customer      Order API       Payment API        PG         paid events
  person       service ·        service ·       external    queue · Kafka
               order-api       payment-api
   │ 1. checkout │                │               │               │
   │────────────▶│ 2. charge      │               │               │
   │             │───────────────▶│ 3. approve    │               │
   │             │                │──────────────▶│               │
   │             │                │ return · approved             │
   │             │                │◁- - - - - - - │               │
   │             │                │ 4. publish                    │
   │             │                │ async · ① payment.paid        │
   │             │                │──────────────────────────────>│
   │ return · 201│                │               │               │
   │◁- - - - - - │                │               │               │
notes: 2 and the order write share one transaction.
cards: [① payment.paid   topic]
```
