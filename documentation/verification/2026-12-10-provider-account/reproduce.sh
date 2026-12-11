#!/bin/sh
# Run from the root of a throwaway worktree of the end state, prepared with `sh .agents/worktree-setup.sh`.
set -u
echo "== checks"
bun run typecheck 2>&1 | grep -c "error TS"
bunx biome check . 2>&1 | grep "^Found"
bun run test 2>&1 | grep -E "^ +(Test Files|Tests) "
echo "== process-wide maps left in the harness's key module"
grep -c "new Map" packages/service/src/harness/accountKeys.ts
report=$(mktemp)
trap 'rm -f "$report"' EXIT
for mutation in key restart unreadable removed probe drop own recovery captured unresolved; do
  python3 documentation/verification/2026-12-10-provider-account/mutate.py "$mutation" || exit 1
  printf '== %s: ' "$mutation"
  rm -f "$report"
  output=$(bun run test packages/service --retry=0 --reporter=default --reporter=json --outputFile="$report" 2>&1)
  git checkout -q -- packages/service/src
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
done
