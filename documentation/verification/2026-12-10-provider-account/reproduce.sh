#!/bin/sh
# Run from the root of a throwaway worktree of the end state, prepared with `sh .agents/worktree-setup.sh`.
set -u
echo "== checks"
bun run typecheck 2>&1 | grep -c "error TS"
bunx biome check . 2>&1 | grep "^Found"
bun run test 2>&1 | grep -E "^ +(Test Files|Tests) "
echo "== process-wide maps left in the harness's key module"
grep -c "new Map" packages/service/src/harness/accountKeys.ts
for mutation in key restart unreadable removed probe drop own recovery; do
  python3 documentation/verification/2026-12-10-provider-account/mutate.py "$mutation" || exit 1
  printf '== %s: ' "$mutation"
  output=$(bun run test packages/service --retry=0 2>&1)
  tests=$(printf '%s\n' "$output" | grep -E "^ +Tests ")
  git checkout -q -- packages/service/src
  if [ -z "$tests" ]; then
    printf '\n%s\n' "$output" >&2
    exit 1
  fi
  printf '%s\n' "$tests"
done
