# Data flow

## Question it answers

Where does the data come from, and where does it go?

## Must draw

- Where the data is first created.
- Where it is last used.
- Every place it is stored on the way.
- Which domain or service holds each place: one group each.
- Every step that changes its shape.
- The path sensitive data takes.

## Notation only this kind uses

- An arrow is the data moving, named by the data and not by the call. Its
  second line is the shape and any sensitive value in it by name
  (`orders row · 카드 번호`). A batch move is dashed with `batch`.
- No branches or loops. When the path depends on a condition, draw a flow and
  branch drawing instead.
- Say how late each copy may be when the code or the configuration says it.
- What is sent and what is stored are two facts: say each on its own arrow.

## Limits

About twelve boxes. Past that, split at a store into drawings side by side.

## Example drawing

```
Where does order data end up?

[Order API] ─orders row · address─▶ (Orders DB) ─CDC event─▶ |orders topic|
     ─▶ [ETL job] ─daily batch─▶ (warehouse) ─report rows─▶ [finance dashboard]
```
