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
bun run test 2>&1 | grep -E "^ +(Test Files|Tests) "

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
  TRACE_OUT="$1" bunx vitest run apps/app/test/shell/zzWindowTrace.test.ts --retry=0 2>&1 | grep -E "^ +Tests "
  rm apps/app/test/shell/zzWindowTrace.test.ts
}
echo "== what the window draws, after and before"
traces=$(mktemp -d)
trace "$traces/after.txt"
git checkout -q "$before" -- apps/app/src apps/app/App.tsx
trace "$traces/before.txt"
git restore -q --source=HEAD --staged --worktree apps/app
wc -l < "$traces/after.txt"
if cmp -s "$traces/before.txt" "$traces/after.txt"; then echo "identical"; else echo "different: $traces"; fi
echo "== screen tests on the end state"
bunx vitest run apps/app/test/shell/windowScreens.test.ts --retry=0 2>&1 | grep -E "^ +Tests "
without_screens

mutate="$proof/mutate.py"
names=$(python3 "$mutate" check) || exit 1
for mutation in $names; do
  python3 "$mutate" "$mutation" || exit 1
  echo "== $mutation, repository tests, then with the screen tests"
  bunx vitest run apps/app --retry=0 2>&1 | grep -E "^ +Tests "
  screens
  bunx vitest run apps/app --retry=0 2>&1 | grep -E "^ +Tests "
  without_screens
  git checkout -q -- apps/app/src
done
