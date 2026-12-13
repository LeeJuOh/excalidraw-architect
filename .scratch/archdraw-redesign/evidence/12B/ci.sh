#!/usr/bin/env bash
# The five CI commands in CI's order, each one's last lines and exit code.
#
#   bash .scratch/archdraw-redesign/evidence/12B/ci.sh > ci.txt
set -u
cd "$(dirname "$0")/../../../.."
echo "head $(git rev-parse --short HEAD), dirty files: $(git status --porcelain | grep -v '^??' | wc -l | tr -d ' ')"
log=$(mktemp)
trap 'rm -f "$log"' EXIT
run() {
  echo "=== $*"
  "$@" > "$log" 2>&1
  local code=$?
  grep -E "checks? passed|check\(s\) failed|^not ok|passed \(|failed|assertions passed|error TS" "$log" | tail -30
  echo "exit $code"
}
run npm run type-check
run npm run type-check:frontend
run npm run build
run npm test
run npx playwright test
