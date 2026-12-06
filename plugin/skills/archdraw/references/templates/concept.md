# Technical concept

## Question it answers

How does this concept work?

## Must draw

- The problem the concept solves, in one sentence under the title.
- The parts that move, and how they move.
- One case where the concept reaches its limit.

## Notation only this kind uses

- No fixed shape: draw a shape that moves the way the concept does — a ring
  for a hash ring, a log for a write-ahead log, lanes for a race. See the
  **Concept** entry under "Notation per diagram kind" in `guide://canvas`.
- Use this system's real names and values, not textbook ones.
- One concept per drawing.

## Limits

One concept per drawing. A second concept goes in its own drawing beside.

## Example drawing

```
How does the cache stay fresh?
Problem: product pages read prices far more often than prices change.

[Page] ─read─▶ (cache) ─miss─▶ (Products DB)
                  ▲                │
                  └── fill, 5 min ─┘
limit: a price changed in the DB stays old in the cache for up to 5 min
```
