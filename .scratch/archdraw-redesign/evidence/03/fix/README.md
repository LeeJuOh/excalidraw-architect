# 03 fix: writes the layout check broke or slowed

Evidence for the fix of review defects 1 to 3 of PR #9 (task 03). Base is
`a769334` (main before task 03), pre-fix is `425df53` (main with task 03), head
is this branch. All runs on one Mac, Node 24.22.1, 12 cores, load average 1.3 to 2.1.

## Repro scripts

The review's scripts were copied, unchanged, into untracked `repro/` (Gemini)
and `.repro/` (Opus) folders of the worktree and run from its root, so they
use this worktree's `dist/`. The only edit is the two absolute paths in the
copy of `.repro/harness.mjs`: `HEAD` points at this worktree's `dist`, `BASE`
at a `tsc` build of `a769334`.

| Defect | Before | After |
|---|---|---|
| 1. Stored write answers 400 | `01-before.txt`: head `400, 400, 400`, `Cannot read properties of null (reading 'x')`; sync case `400` | `01-after.txt`: head `200, 200, 200`; sync case `200` |
| 2. CLI apply list is stale | `02-before.txt`: 4 of 4 cases differ from the canvas | `02-after.txt`: 4 of 4 cases equal the canvas |
| 3. Slow writes on a 3000-element column | `03-perf-column-before.txt` | `03-perf-column-after.txt` |

## Checks

- `check-layout-before.txt`: `scripts/check-layout.mjs` at `425df53`.
- `check-layout-failing.txt`: the new cases at commit `fa8a61a`, before any fix. Three fail.
- `unit.txt`, `playwright.txt`: the five unit commands at the head.
- Mutation runs (not kept as files): with the label bound made to ignore
  wrapping, or with `turn` leaving width and height unswapped, or with apply
  leaving out what the server moved, `check-layout` fails.
- `same-results.mjs`: old and new builds give the same problems on the 70
  saved snapshots, the column, a row and a scene with an oversized region and
  arrows (73 scenes, 50213 written sets, 301 problems; `same-results.txt`).
  Run as `node same-results.mjs <425df53 dist> <head dist> <files>`.

## Measurements

`probe-column.mjs` alternates base and head on fresh servers, 5 runs each, and
fails on any non-200 answer. Per run: one batch of 2999 elements, then the
median of 11 strokeColor PUTs.

| File | Build | Batch median (base max) | PUT median (base max) |
|---|---|---|---|
| `03-probe-column-before.txt` | pre-fix | 120.8 ms (40.0) | 2.339 ms (0.685) |
| `03-probe-column-after-dy.txt` | arrow label bound only | 125.0 ms (40.7) | 0.926 ms (0.652) |
| `03-probe-column-after-labels.txt` | box and arrow label bound | 123.5 ms (40.3) | 0.756 ms (0.747) |
| `03-probe-column-final.txt` | head | 55.0 ms (40.5) | 0.745 ms (0.708) |
| `03-probe-column-final-2.txt` | head | 54.6 ms (39.9) | 0.831 ms (0.728) |
| `03-probe-column-check-stubbed.txt` | head with `layoutProblemsFor` returning `[]` | 37.3 ms (41.3) | 0.468 ms (0.688) |

Neither number meets the bar of condition 3. An earlier head without the last
commit measured the PUT at 0.714 ms against a base max of 0.747 ms in one set
and 0.766 against 0.675 in another, so the PUT sits at the edge of base noise
while the batch is about 15 ms above it.

What limits each number:

- Batch. Before, the check swept over x only. In a column every box shares
  the same x, so it compared every pair: the full check took 78 ms on the
  column and 3.4 ms on the same scene laid out as a row. Head sweeps along the
  axis the boxes spread over more, and groups the written elements without
  copying arrays (cold check in process 18.7 ms to 15.4 ms). The rest of the
  gap to base is the check of 2999 written elements: with the check stubbed,
  head equals base. `03-batch-check-profile.txt` splits a cold batch check
  (20 ms under the profiler): building the element models 25 %, the checks
  32 %, garbage collection 26 %, with no single hot spot.
- PUT. Before, `mayReach` let every labelled arrow and every labelled box
  above the write through, so one write laid out about 2250 labels. Head
  bounds a label by its tallest layout, one line per character. The cold
  check of one write fell from 1.68 ms to about 0.2 ms in process. What is
  left is one pass over the 3000 members of the drawing (`mayReach` and
  collecting the members, about 65 % of that time). With the check stubbed,
  head equals base. A long-lived server runs the check warm in about 0.09 ms.

`probe-frame-write.mjs` alternates base, pre-fix and head on the 2731-element
probe scene (`04-probe-frame-write.txt`). Head and pre-fix do not differ: frame
rename 0.624 ms and 0.615 ms, box move 0.368 ms and 0.401 ms, with ranges that
overlap. The frame rename is still above base (0.327 ms); that is task 03's
own cost, not this fix's.
`04-perf-regression-before.txt` and `04-perf-regression-after.txt` are the
review's repro 04, run in separate sessions.

`grid-not-shipped-*` files are runs of a uniform-grid index that was tried
and dropped: the column batch took 60 ms, and a write to a 168-member frame
cost 0.40 ms in process against 0.22 ms for the sweep.
