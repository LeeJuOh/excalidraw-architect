# Code structure

## Question it answers

How is the inside of one service put together?

## Must draw

- The layer or module groups, named in this project's own architecture style
  (hexagonal, clean, three-tier — read it from package names, layer rules
  and module structure; ask when you cannot).
- The direction of every dependency that crosses a layer, exactly as the
  code has it.
- Ports and the classes that implement them.
- Where the service touches the outside: its entry points and its adapters
  to stores and other systems.

## Notation only this kind uses

- Draw it as the **Code structure** entry under "Notation per diagram kind"
  in `guide://canvas` says: which layer sits on top, how calls, implements,
  extends and owns differ, and how many members a class lists.
- A dependency that breaks the project's layer rule gets the defect badge.
- When a module is itself a layer, draw the modules; do not add a second
  layer drawing.

## Limits

About nine boxes. Past that, draw one drawing per module or per layer
boundary, side by side.

## Example drawing

```
How is order-service put together?

┌ adapter-in ───────────────┐
│ OrderController           │
└────────────┬──────────────┘
             │ calls
┌ application ▼─────────────────────────┐
│ PlaceOrderService ──calls──▶ OrderRepository (port)
└───────────────────────────────▲───────┘
                                ┆ implements
┌ adapter-out ──────────────────┴───────┐
│ JpaOrderRepository ──▶ (Orders DB)    │
└───────────────────────────────────────┘
```
