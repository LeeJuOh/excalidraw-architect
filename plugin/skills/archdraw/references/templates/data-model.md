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

- Tables are contract cards with their fields. No arrows: a relationship is a
  line with the counts at both ends (`crowfoot_one`, `crowfoot_many`,
  `crowfoot_one_or_many`) and the delete rule as its label. A reference the
  database does not enforce is dashed and labelled `no FK`.
- A NOT NULL column being added says in the constraints how existing rows get
  a value.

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
