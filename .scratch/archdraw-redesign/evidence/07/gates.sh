#!/usr/bin/env bash
# Each guard of task 07, taken out of a copy of the build, and what
# scripts/check-legend.mjs (or the browser check) says then. The copy lives in
# a temporary folder, so the checkout's dist/ is not touched.
#
#   npm run build && bash .scratch/archdraw-redesign/evidence/07/gates.sh
set -u
repo=$(cd "$(dirname "$0")/../../../.." && pwd)
copy=$(mktemp -d)
trap 'rm -rf "$copy"' EXIT
rsync -a --exclude node_modules --exclude .git --exclude .scratch --exclude test-results --exclude playwright-report "$repo/" "$copy/"
ln -s "$repo/node_modules" "$copy/node_modules"
cp -R "$copy/dist" "$copy/dist-orig"
cd "$copy"

check() { node scripts/check-legend.mjs 2>&1 | grep -E "^not ok|checks passed|check\(s\) failed"; }
restore() { rm -rf dist; cp -R dist-orig dist; }

echo "== head: no guard taken out"
check

echo "== 1. the legend reads its own elements as marks (readDrawings ignores legendOf)"
sed -i '' 's/const owner = legendOf(el);/const owner = undefined;/' dist/core/legend.js
check; restore

echo "== 2. legend elements stay in the drawing projection (drawing-revisions.ts)"
sed -i '' 's/ \&\& !isLegend(el))/)/; s/!el.isDeleted \&\& !isLegend(el) ? frameOf/!el.isDeleted ? frameOf/' dist/core/drawing-revisions.js
check; restore

echo "== 3. the layout check reads legend elements (layout-check.ts)"
sed -i '' 's/if (decorationOf(el) !== undefined || legendOf(el) !== undefined)/if (decorationOf(el) !== undefined)/' dist/core/layout-check.js
check; restore

echo "== 4. describe_scene shows legend elements (describe.ts)"
sed -i '' 's/decorationOf(el) === undefined \&\& legendOf(el) === undefined/decorationOf(el) === undefined/' dist/core/describe.js
check; restore

echo "== 5. a sync does not fit legends (server.ts fitDerived)"
sed -i '' 's/    fitLegends(change, scope);/    if (scope) fitLegends(change, scope);/' dist/server.js
check; restore

echo "== 7. a scoped fit leaves a legend piece another drawing names in place (legend.ts readDrawings)"
sed -i '' 's/read(owner) ? owner : read(el.frameId) ? el.frameId : undefined/read(owner) ? owner : undefined/' dist/core/legend.js
check; restore

echo "== 6. the fit compares a text's width, which the tab measures again (legend.ts fits); real tab"
sed -i '' 's/return (el.originalText ?? el.text) === want.text \&\&/return close(el.width, want.width) \&\& (el.originalText ?? el.text) === want.text \&\&/' dist/core/legend.js
grep -c 'close(el.width, want.width) && (el.originalText' dist/core/legend.js
npx playwright test tests/browser/legend.spec.mjs --reporter=line 2>&1 | grep -E "passed|failed|✘|Expected|Received" | head -8
restore
