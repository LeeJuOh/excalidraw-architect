# Data model

## Question it answers

What shape is the data, and how is it connected?

## Must draw

- Primary keys, and foreign keys with the table they point at.
- Which columns allow NULL and which are unique.
- How many rows sit at each end of every relationship.
- The delete rule of every relationship.
- The columns that change, with their change marks.

## Notation only this kind uses

- Draw it as the **Data model** entry under "Notation per diagram kind" in
  `guide://canvas` says: tables are table cards, relationship lines carry the
  counts at both ends and the delete rule, and a reference the database does
  not enforce is told apart.
- No arrows: relationships are lines.
- A NOT NULL column being added says how existing rows get a value.
- Never put the DDL or the entity code on the canvas.

## Limits

About five tables and eight rows per table. Fold the unchanged columns; past
five tables, draw one drawing per aggregate side by side.

## Example drawing

```
Which tables make up an order?

┌ orders ───────────────┐            ┌ order_items ──────────┐
│ PK id        bigint   │ 1 ────── * │ PK id        bigint   │
│    status    text     │  cascade   │ FK order_id  bigint   │
│ +  coupon_id bigint?  │            │    qty       int      │
│ + 6 unchanged columns │            └───────────────────────┘
└───────────────────────┘
```
