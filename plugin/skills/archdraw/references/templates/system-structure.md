# System structure

## Question it answers

What is there, and how is it connected?

## Must draw

- The side that starts the flow: a person, a scheduler, or another of our
  services.
- Every external system the drawn services reach.
- Every store they read or write, with the arrows to it.
- One boundary around our system, its name at the top left.
- Inside it, one group per domain — the range where one business vocabulary
  holds. Leave the groups out when there is one domain or the code cannot
  split them; group by repository or deploy unit when the user asks.

## Notation only this kind uses

- Arrows point where a request or a message goes. A queue's arrow to its
  consumer points at the consumer too and says it delivers. Draw no
  responses.
- Where two domain groups meet, say in words which side is upstream (its
  change forces the other to change) and which is downstream. Add the
  integration pattern when the code shows it: open host service (OHS),
  published language (PL), anticorruption layer (ACL), conformist (CF).
  Only what the code shows — a translation layer, the other side's types
  used as they are, a published API or schema; otherwise only upstream and
  downstream, or nothing. Never team relationships.
- One such mark per pair of domains. When one pair has several integration
  points with different patterns, put the pattern beside each arrow. Mark
  the edge to an external system the same way.
- A box that belongs to two domains sits inside the boundary, outside the
  groups. A topic or a queue sits in its publisher's group, or outside the
  groups when two domains publish to it.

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

[Customer]──place order──▶┌ shop ──────────────────────────────────────┐
                          │ ┌ Order ─────────┐ upstream ┌ Payment ────┐ │
                          │ │ Order API ─────┼─ OHS ───▶│ Payment API │─┼─▶ [PG (external)]
                          │ │   │ write      │downstream│   │ publish │ │
                          │ │ (Orders DB)    │          │ |paid queue|│ │
                          │ └────────────────┘          └───┼─────────┘ │
                          │ ┌ Shipping ─────────┐  deliver  │           │
                          │ │ Shipping worker ◀─┼───────────┘           │
                          │ └───────────────────┘                       │
                          └─────────────────────────────────────────────┘
```
