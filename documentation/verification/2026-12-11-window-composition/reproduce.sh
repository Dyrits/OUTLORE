#!/bin/sh
# Run from the root of a throwaway worktree of the end state, prepared with `sh .agents/worktree-setup.sh`.
set -u
proof=documentation/verification/2026-12-11-window-composition
[ -z "$(git status --porcelain)" ] || { echo "The worktree is not clean."; exit 1; }
# The last commit that has the screen tests and still the old code.
before=$(git log -1 --format=%H --grep='^Test what each window draws before moving it') || exit 1
echo "== checks"
bun run typecheck 2>&1 | grep -c "error TS"
bunx biome check . 2>&1 | grep "^Found"
# A breakage is seen only against a passing run, so a failing one stops here.
output=$(bun run test 2>&1) || { printf '%s\n' "$output" >&2; exit 1; }
printf '%s\n' "$output" | grep -E "^ +(Test Files|Tests) "

# The screen tests and the trace replace modules to see what mounts, so they are kept here and copied in to run.
screens() {
  cp "$proof/screens/screenProbes.ts" apps/app/test/fixtures/screenProbes.ts
  cp "$proof/screens/windowScreenHarness.ts" apps/app/test/shell/windowScreenHarness.ts
  cp "$proof/screens/windowScreens.test.ts" apps/app/test/shell/windowScreens.test.ts
}
without_screens() {
  rm apps/app/test/fixtures/screenProbes.ts apps/app/test/shell/windowScreenHarness.ts apps/app/test/shell/windowScreens.test.ts
}
screens

# Writes down everything the window draws, with the sources as they stand.
trace() {
  cp "$proof/windowTrace.test.ts" apps/app/test/shell/zzWindowTrace.test.ts
  TRACE_OUT="$1" bun run test apps/app/test/shell/zzWindowTrace.test.ts --retry=0 2>&1 | grep -E "^ +Tests "
  rm apps/app/test/shell/zzWindowTrace.test.ts
}
echo "== what the window draws, after and before"
traces=$(mktemp -d)
trace "$traces/after.txt"
git checkout -q "$before" -- apps/app/src apps/app/App.tsx
trace "$traces/before.txt"
git restore -q --source=HEAD --staged --worktree apps/app
wc -l < "$traces/after.txt"
if cmp -s "$traces/before.txt" "$traces/after.txt"; then echo "identical"; else echo "different: $traces"; exit 1; fi
echo "== screen tests on the end state"
output=$(bun run test apps/app/test/shell/windowScreens.test.ts --retry=0 2>&1) || { printf '%s\n' "$output" >&2; exit 1; }
printf '%s\n' "$output" | grep -E "^ +Tests "
without_screens

mutate="$proof/mutate.py"
report=$(mktemp)
trap 'rm -f "$report"' EXIT
# The app's tests as the repository runs them; a suite that fails to load, or an unhandled error, would count as a
# breakage noticed without being one.
app_tests() {
  rm -f "$report"
  output=$(bun run test apps/app --retry=0 --reporter=default --reporter=json --outputFile="$report" 2>&1)
  tests=$(printf '%s\n' "$output" | grep -E "^ +Tests ")
  errors=$(printf '%s\n' "$output" | grep -E "^ +Errors ")
  if [ -z "$tests" ] || [ -n "$errors" ] || ! python3 -c '
import json, sys
data = json.load(open(sys.argv[1]))
load_failures = [
    r["name"] for r in data.get("testResults", [])
    if r.get("status") == "failed" and not any(a.get("status") == "failed" for a in r.get("assertionResults", []))
]
if load_failures:
    sys.exit(f"suite load failure(s): {load_failures}")
' "$report"; then
    printf '\n%s\n' "$output" >&2
    exit 1
  fi
  printf '%s\n' "$tests"
}
names=$(python3 "$mutate" check) || exit 1
for mutation in $names; do
  python3 "$mutate" "$mutation" || exit 1
  echo "== $mutation, repository tests, then with the screen tests"
  repository=$(app_tests) || exit 1
  printf '%s\n' "$repository"
  screens
  with_screens=$(app_tests) || exit 1
  printf '%s\n' "$with_screens"
  without_screens
  git checkout -q -- apps/app/src
  # A breakage that neither run notices would leave every test passing; some are seen only with the screen tests.
  case "$repository$with_screens" in
    *failed*) ;;
    *) echo "no test failed: the breakage went unnoticed" >&2; exit 1 ;;
  esac
done
