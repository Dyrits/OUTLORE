#!/bin/sh
# Run from the root of a throwaway worktree of the end state, prepared with `sh .agents/worktree-setup.sh`.
set -u
proof=documentation/verification/2026-12-13-companion-chain-and-writes
[ -z "$(git status --porcelain)" ] || { echo "The worktree is not clean."; exit 1; }

echo "== retired hubs absent"
for retired in apps/app/src/editors/runnerPickers.tsx apps/app/src/foundation/acting.ts; do
  if [ -e "$retired" ]; then
    echo "still present: $retired" >&2
    exit 1
  fi
  echo "absent: $retired"
done

echo "== checks"
typecheck_output=$(bun run typecheck 2>&1) || { printf '%s\n' "$typecheck_output" >&2; exit 1; }
printf '%s\n' "$typecheck_output" | grep -c "error TS" || true
biome_output=$(bunx biome check . 2>&1) || { printf '%s\n' "$biome_output" >&2; exit 1; }
printf '%s\n' "$biome_output" | grep "^Found"

# A breakage is seen only against a passing run, so a failing one stops here.
full_output=$(bun run test 2>&1) || { printf '%s\n' "$full_output" >&2; exit 1; }
printf '%s\n' "$full_output" | grep -E "^ +(Test Files|Tests) "

mutate="$proof/mutate.py"
report=$(mktemp)
cleanup() {
  git checkout -q -- packages/contracts/src packages/service/src apps/app/src 2>/dev/null || true
  rm -f "$report"
}
trap cleanup EXIT

run_target() {
  target="$1"
  rm -f "$report"
  output=$(bun run test "$target" --retry=0 --reporter=default --reporter=json --outputFile="$report" 2>&1)
  tests=$(printf '%s\n' "$output" | grep -E "^ +Tests ")
  errors=$(printf '%s\n' "$output" | grep -E "^ +Errors ")
  if [ -z "$tests" ] || [ -n "$errors" ] || ! python3 -c '
import json, sys
data = json.load(open(sys.argv[1]))
load_failures = [
    suite["name"] for suite in data.get("testResults", [])
    if suite.get("status") == "failed" and not any(assertion.get("status") == "failed" for assertion in suite.get("assertionResults", []))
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
  target=$(python3 "$mutate" target "$mutation") || exit 1
  python3 "$mutate" "$mutation" || exit 1
  echo "== $mutation ($target)"
  result=$(run_target "$target") || exit 1
  printf '%s\n' "$result"
  git checkout -q -- packages/contracts/src packages/service/src apps/app/src
  case "$result" in
    *failed*) ;;
    *) echo "no test failed: the breakage went unnoticed" >&2; exit 1 ;;
  esac
done
