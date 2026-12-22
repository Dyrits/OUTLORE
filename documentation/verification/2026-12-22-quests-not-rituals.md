# Proof: an Outpost counts its quests, not its Rituals

- **Verdict:** not proven overall: C1 to C3 are proven for the web app, C4 is unproven
- **Work:** working tree on the branch of pull request 61
- **Agreement:** candidate 4 of the [architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html)
- **Environment:** Linux container; Expo web export driven by Playwright (Chromium) at 390x844 and 1600x900, against a throwaway service on the fake harness, with one quest and one Ritual in the `atlas` Outpost
- **Date:** 2026-12-22

## Claims

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | The phone's menu counts an Outpost's quests and leaves its Rituals out | proven |
| C2 | The desktop sidebar's tree still lists the quest and not the Ritual | proven |
| C3 | The count follows one rule for an Outpost and for the Borderlands | proven |
| C4 | The channel's dot and the Outpost panel read as before, now through the same filter | unproven |

## Evidence

| Claim | Check | Before or mutant | End state |
| --- | --- | --- | --- |
| C1 | Phone menu | Starting commit: "atlas. 2 quests" ([screenshot](2026-12-22-quests-not-rituals/menu-before.png)) | "atlas. 1 quest" ([screenshot](2026-12-22-quests-not-rituals/menu-after.png)) |
| C2 | Desktop tree, Outpost unfolded | Mutant whose tree keeps Rituals: the Ritual "Morning round" shows | quest shown, Ritual not |
| C3 | `outpostFilter.test.ts` | Failed before the function existed; fails on a mutant that counts Rituals | 2 passed |

Reproduced by the same agent: the end state was driven three times at phone size from fresh service data.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | 297 files, 2303 passed, 4 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

## Not proven

C4: not observed on screen. Both read the mission list that the service sends without Rituals unless asked (`includeRituals`), so the filter removes nothing there.

## Reproduce

Build the throwaway service as in [the channel-read proof](2026-12-22-channel-read.md#reproduce), then:

```sh
cp documentation/verification/2026-12-22-quests-not-rituals/menu.js.txt /tmp/drive/menu.js
(cd apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web)
# Start the service on empty data before each run.
node /tmp/drive/menu.js /tmp/web phone   # or desktop
node node_modules/vitest/vitest.mjs run apps/app/test/foundation/outpostFilter.test.ts
```

## New files

`apps/app/test/foundation/outpostFilter.test.ts` (moved from `test/shell/outpostRoster.test.ts` and extended), and the script and screenshots beside this proof.
