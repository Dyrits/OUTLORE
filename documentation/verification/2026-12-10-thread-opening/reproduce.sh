#!/bin/sh
# Run from the root of a throwaway worktree of the end state, prepared with `sh .agents/worktree-setup.sh`.
set -u
echo "== checks"
bun run typecheck 2>&1 | grep -c "error TS"
bunx biome check . 2>&1 | grep "^Found"
bun run test 2>&1 | grep -E "^ +(Test Files|Tests) "
for mutation in wake savepoint replay channel anchor chronicler takeover order errand combine; do
  python3 documentation/verification/2026-12-10-thread-opening/mutate.py "$mutation" || exit 1
  printf '== %s: ' "$mutation"
  bunx vitest run packages/service/test/work --retry=0 2>&1 | grep -E "^ +Tests "
  git checkout -q -- packages/service/src
done
echo "== the two behavior tests on the starting commit"
end=$(git rev-parse HEAD)
git checkout -q --detach 36cb8e17
git checkout -q "$end" -- packages/service/test/work/suggestionBackups.test.ts packages/service/test/work/realmStartAdmission.test.ts
bunx vitest run packages/service/test/work/suggestionBackups.test.ts packages/service/test/work/realmStartAdmission.test.ts --retry=0 2>&1 | grep -E "^ +Tests "
git checkout -q HEAD -- packages/service/test
git checkout -q --detach "$end"
