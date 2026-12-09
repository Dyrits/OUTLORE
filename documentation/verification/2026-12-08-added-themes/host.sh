#!/bin/sh
# sh documentation/verification/2026-12-08-added-themes/host.sh (from the checkout's root)
# Runs the host's Realm record tests with their changed theme replaced by each added one, so a real store keeps it.
set -e
copy=packages/service/test/work/zzAddedTheme.test.ts
trap 'rm -f "$copy"' EXIT
for name in DeepNight Tide Parchment; do
  sed "s/name: \"Flexoki\"/name: \"$name\"/g" packages/service/test/work/realmRecords.test.ts > "$copy"
  printf '%s: ' "$name"
  status=0
  output=$(bun run test "$copy" 2>&1) || status=$?
  printf '%s\n' "$output" | grep ' Tests ' || true
  if [ "$status" -ne 0 ]; then
    exit "$status"
  fi
done
