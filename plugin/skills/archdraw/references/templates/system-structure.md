# System structure

## Question it answers

What is there, and how is it connected?

## Must draw

- The side that starts the flow: a person, a scheduler, or another of our
  services.
- Every external system the drawn services reach.
- Every store they read or write, with the arrows to it.
- The job each box does in this system, on its second line.
- Every table and topic an arrow reads, writes, publishes or delivers, by
  number on the arrow and by card under the drawing.
- One boundary around our system, its name at the top left.
- Inside it, one group per domain — the range where one business vocabulary
  holds. Leave the groups out when there is one domain or the code cannot
  split them; group by repository or deploy unit when the user asks.

## Notation only this kind uses

- An arrow points where a request or a message goes. A queue's arrow to its
  consumer points at the consumer and says it delivers. Draw no responses.
- Draw each service once. Two calls from one caller to it share one arrow:
  `"주문 생성 · 주문 취소\nPOST /orders\nDELETE /orders/:id"`.
- One resource with several roles is a group named for it with a box per
  role: `cache · Redis` and `queue · Redis` inside `공유 Redis`. Separate
  resources carry their own names. When the code does not say, keep them
  apart and write below that sharing is unconfirmed.
- Where two domain groups meet, say which side is upstream (its change forces
  the other to change) and which is downstream. Add the pattern only when the
  code shows it: open host service (OHS), published language (PL),
  anticorruption layer (ACL), conformist (CF). One mark per pair of domains,
  or one beside each arrow when the patterns differ; the same for an external
  system. Never team relationships.
- A box that belongs to two domains sits inside the boundary, outside the
  groups. A topic or a queue sits in its publisher's group, or outside when
  two domains publish to it.

## Limits

About twelve boxes. Past that, draw an overview with each domain folded into
one box, the same upstream and downstream marks between the folded boxes,
and beside it a zoom-in drawing of the domain the question is about. If that
passes the limit again, split it by flow. When the user asks about another
domain, add another zoom-in drawing beside. When the domains cannot be told
apart, do not fold.

## Example drawing

```
How is an order paid?
Orders call payments and wait; shipping hears about payment through a queue.

[Customer]──place order──▶┌ shop ────────────────────────────────────────────┐
           POST /orders   │ ┌ Order ───────────┐ upstream ┌ Payment ───────┐ │  approve
                          │ │ Order API ───────┼─ OHS ───▶│ Payment API ───┼─┼─▶ [PG]
                          │ │   │ save order   │downstream│   │ publish    │ │
                          │ │   │ ① orders     │          │   │ async      │ │
                          │ │   ▼              │          │   │ ② paid     │ │
                          │ │ (Orders DB)      │          │   ▼            │ │
                          │ └──────────────────┘          │ |paid events|  │ │
                          │ ┌ Shipping ─────────┐ deliver └───┼────────────┘ │
                          │ │ Shipping worker ◀─┼─ async ─────┘              │
                          │ └───────────────────┘  ② paid                    │
                          └──────────────────────────────────────────────────┘
second lines: Order API "service · order-api" · Orders DB "PostgreSQL · orders"
              paid events "queue · Kafka" · PG "external"
cards: [① orders   table] [② paid   topic]
```
