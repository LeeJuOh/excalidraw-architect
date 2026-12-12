#!/usr/bin/env bash
# Task 12C performance: the task 07 probe on main and on this branch, main
# first, alternating, five runs of each for `update` and for `sync`. Each run
# prints one JSON line; the summary gives each side's medians, the median of
# them and the range, and fails a mode whose branch median is above main's
# highest run.
#
#   bash .scratch/archdraw-redesign/evidence/12C/perf.sh <main checkout with dist/> > perf.jsonl
set -u
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../../../.." && pwd)
main=${1:?main checkout with a built dist/}
probe="$here/../07/probe.mjs"
for mode in update sync; do
  for i in 1 2 3 4 5; do
    node "$probe" "$main" "$mode" | sed 's/^{/{"side":"main",/'
    node "$probe" "$repo" "$mode" | sed 's/^{/{"side":"branch",/'
  done
done
