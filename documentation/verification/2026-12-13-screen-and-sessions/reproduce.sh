#!/bin/sh
# Run from the root of a throwaway worktree of the end state, prepared with `sh .agents/worktree-setup.sh`.
set -u
mutate=documentation/verification/2026-12-13-screen-and-sessions/mutate.py
# Each mutation is undone with `git checkout -- apps/app/src`, which would also discard an edit made there.
git diff --quiet -- apps/app/src || { echo "apps/app/src has unstaged changes: stage or stash them first." >&2; exit 1; }
echo "== checks"
output=$(bun run typecheck 2>&1) || { printf '%s\n' "$output" >&2; exit 1; }
printf '%s\n' "$output" | grep -c "error TS"
output=$(bunx biome check . 2>&1) || { printf '%s\n' "$output" >&2; exit 1; }
printf '%s\n' "$output" | grep "^Found"
# A breakage is seen only against a passing run, so a failing one stops here.
output=$(bun run test 2>&1) || { printf '%s\n' "$output" >&2; exit 1; }
printf '%s\n' "$output" | grep -E "^ +(Test Files|Tests) "
echo "== imports from phone/ left in foundation/"
grep -rnE 'from ["'\''](\.\./)+phone(/|["'\''])' apps/app/src/foundation | wc -l
names=$(python3 "$mutate" check) || exit 1
report=$(mktemp)
trap 'rm -f "$report"; git checkout -q -- apps/app/src' EXIT
for mutation in $names; do
  python3 "$mutate" "$mutation" || exit 1
  printf '== %s: ' "$mutation"
  rm -f "$report"
  output=$(bun run test apps/app --retry=0 --reporter=default --reporter=json --outputFile="$report" 2>&1)
  git checkout -q -- apps/app/src
  tests=$(printf '%s\n' "$output" | grep -E "^ +Tests ")
  errors=$(printf '%s\n' "$output" | grep -E "^ +Errors ")
  # A suite that fails to load, or an unhandled error, would count as a breakage noticed without being one.
  if [ -z "$tests" ] || [ -n "$errors" ] || ! python3 -c '
import json, sys
data = json.load(open(sys.argv[1]))
load_failures = [
    suite["name"] for suite in data.get("testResults", [])
    if suite.get("status") == "failed"
    and not any(assertion.get("status") == "failed" for assertion in suite.get("assertionResults", []))
]
if load_failures:
    sys.exit(f"suite load failure(s): {load_failures}")
# A breakage the tests do not notice would leave every assertion passing.
if not any(
    assertion.get("status") == "failed"
    for suite in data.get("testResults", [])
    for assertion in suite.get("assertionResults", [])
):
    sys.exit("no test failed: the breakage went unnoticed")
' "$report"; then
    printf '\n%s\n' "$output" >&2
    exit 1
  fi
  printf '%s\n' "$tests"
done
