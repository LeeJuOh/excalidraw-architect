# Timeline

## Question it answers

Who holds what for how long, and who waits for whom?

## Must draw

- The time unit and a scale.
- Every bar at its length, with the length written on it.
- Who waits for whom.
- The spans that overlap.

## Notation only this kind uses

- Draw it as the **Timeline** entry under "Notation per diagram kind" in
  `guide://canvas` says: one lane per actor, working and waiting bars, and
  how a changed bar keeps its old place.
- Time runs left to right and there are no arrows: who waits for whom shows
  as a waiting bar beside the bar it waits for.
- Lengths come from logs, traces or measurements, with a source line. Made-up
  lengths take the made-up-values mark on the info line (guide, "Marks").
- For an incident, every event carries its time and the `log` evidence tag
  (`../canvas-ops.md`, "Evidence").

## Limits

About six lanes and twelve bars. Past that, split by time window into
drawings one under the other on the same scale.

## Example drawing

```
Why did checkout stall on 3 Dec?

time (s)   0    1    2    3    4    5
request A  [==== holds row lock ====]
request B       [//// waits for A ///][== update ==]
DB pool    [=========== 1 of 1 connections ========]
source: trace 7f3a, 2026-12-03 14:02 UTC
```
