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

- Draw it as the **Sequence** entry under "Notation per diagram kind" in
  `guide://canvas` says: what a participant's box holds, how to reuse a
  lifeline across calls, how the three kinds of message look,
  where a contract's number goes on an asynchronous message, which responses
  to draw, and how a branch or a loop is framed.
- Which contracts get a number and a card is under "Contracts" there. The
  number and the name of a contract stay on one line of the message.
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
