# Data flow

## Question it answers

Where does the data come from, and where does it go?

## Must draw

- Where the data is first created.
- Where it is last used.
- Every place it is stored on the way.
- Every step that changes its shape.
- The path sensitive data takes.

## Notation only this kind uses

- Draw it as the **Data flow** entry under "Notation per diagram kind" in
  `guide://canvas` says: what an arrow's two lines say and how a batch move
  is told apart.
- An arrow is the data moving, named by the data, not by the call that moves
  it.
- No branches or loops. When the path depends on a condition, draw a flow
  and branch drawing instead.
- Say how late each copy may be when the code or the configuration says it.

## Limits

About twelve boxes. Past that, split at a store into drawings side by side.

## Example drawing

```
Where does order data end up?

[Order API] ─orders row · PII─▶ (Orders DB) ─CDC event─▶ |orders topic|
     ─▶ [ETL job] ─daily batch─▶ (warehouse) ─report rows─▶ [finance dashboard]
```
