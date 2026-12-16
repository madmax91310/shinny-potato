#!/usr/bin/env bash
# The source checkout stays clean. Only the manifest needs read access to HEAD.
set -euo pipefail
scenario=${1:?missing scenario}
export GIT_DIR=$(git rev-parse --absolute-git-dir)
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
git archive HEAD | tar -xf - -C "$work"
cd "$work"
export GIT_WORK_TREE="$work" GIT_INDEX_FILE="$work/.index"
npm ci
node scripts/test-simulate-refresh.mjs
node scripts/simulate-refresh.mjs --scenario "$scenario" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
export NODE_OPTIONS="--import=$work/scripts/rehearsal-clock.mjs"
npm run build
test -f .refresh-rehearsal.json
test ! -e dist/.refresh-rehearsal.json
failed=0
for suite in check-built-years test-refresh-window smoke-data-routes playwright-nasdaq-total-return test-performance-currency test-performance-rankings test-equity-duels test-gold-consumers test-verified-connections playwright-tools; do
  echo "::group::$suite"
  node "scripts/$suite.mjs" || failed=1
  echo "::endgroup::"
done
if [[ $scenario == year-rollover || $scenario == future-data ]]; then
  node scripts/playwright-nasdaq-total-return.mjs --webkit --mobile || failed=1
fi
exit "$failed"
