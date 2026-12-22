# Proof: an errand's line shows one status

- **Verdict:** proven for the web app
- **Work:** working tree on the branch of pull request 62
- **Agreement:** candidate 5 of the [architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html); the roll-up rule of [mission tracking](../capabilities/mission-tracking/specifications.md#mission-state)
- **Environment:** Linux container; Expo web export driven by Playwright (Chromium) at 1600x900, against a throwaway service on the fake harness
- **Date:** 2026-12-22

## Claims

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | The History tab shows an errand's status with the work under it | proven |
| C2 | The errand column still shows the rolled-up status, and Archived for an archived errand | proven |

## Evidence

Errands open directly beneath their quest today, so an errand under another is older data. The drive writes it into the scratch database: an errand, and a failing errand moved beneath it.

| Claim | Check | Before or mutant | End state |
| --- | --- | --- | --- |
| C1 | History tab; the service says the parent is Resting itself and shows Failed | Starting commit: parent's dot reads "Resting" ([screenshot](2026-12-22-errand-one-status/history-before.png)) | "Failed" ([screenshot](2026-12-22-errand-one-status/history-after.png)) |
| C2 | `errandColumn.test.ts` and `questTree.test.ts` | A mutant that never says Archived fails 2 tests; one that drops the roll-up fails 3 | pass |

Reproduced by the same agent: the end state was driven twice from fresh service data.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | 297 files, 2304 passed, 4 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

## Not proven

None for the web app. Not run: the Electron window and a phone device.

## Reproduce

Build the throwaway service and make Playwright available as in [the channel-read proof](2026-12-22-channel-read.md#reproduce), then, with the repository at `/home/user/outlore` or the script's path to Electron changed:

```sh
cp documentation/verification/2026-12-22-errand-one-status/history.js.txt /tmp/drive/history.js
(cd apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web)
# Start the service on empty data first.
node /tmp/drive/history.js /tmp/web desktop
node node_modules/vitest/vitest.mjs run apps/app/test/shell/questTree.test.ts apps/app/test/shell/errandColumn.test.ts
```

## New files

The script and screenshots beside this proof. One test was added to `questTree.test.ts`.
