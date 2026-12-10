#!/bin/sh
# Run from the root of a throwaway worktree of the end state, prepared with `sh .agents/worktree-setup.sh`.
set -u
mutate=documentation/verification/2026-12-10-waiting-and-folders/mutate.py
echo "== checks"
bun run typecheck 2>&1 | grep -c "error TS"
bunx biome check . 2>&1 | grep "^Found"
bun run test 2>&1 | grep -E "^ +(Test Files|Tests) "
echo "== imports from work/ left in connectors/"
grep -rn 'from "\.\./work/' packages/service/src/connectors | wc -l
names=$(python3 "$mutate" check) || exit 1
for mutation in $names; do
  python3 "$mutate" "$mutation" || exit 1
  printf '== %s: ' "$mutation"
  bunx vitest run packages/service --retry=0 2>&1 | grep -E "^ +Tests "
  git checkout -q -- packages/service/src
done
