# Use case

## Question it answers

Who uses this system, and for what?

## Must draw

- Every actor: people, external systems, and schedulers that start a job.
- The system's scope: one boundary with the jobs inside and the actors
  outside.
- The jobs left out this time, listed under the drawing so the reader knows
  they were not forgotten.

## Notation only this kind uses

- Draw it as the **Use case** entry under "Notation per diagram kind" in
  `guide://canvas` says: the shape of a job, and how a person differs from
  an actor that is a system or a scheduler. A job is named with a verb
  phrase, by what the system does for the actor.
- An arrow goes from the actor who starts a job to the job.
- No include or extend relationships: a shared step is not a job of its own.

## Limits

About ten jobs and five actors. Past that, split by actor or by area into
drawings side by side.

## Example drawing

```
Who uses the shop?

               ┌ shop ─────────────────────┐
웃 Customer ───┼─▶ ( place an order )      │
     └─────────┼─▶ ( track a delivery )    │
웃 Seller ─────┼─▶ ( list a product )      │
[cron] ────────┼─▶ ( cancel unpaid orders )│
               └───────────────────────────┘
left out: returns, seller payouts
```
