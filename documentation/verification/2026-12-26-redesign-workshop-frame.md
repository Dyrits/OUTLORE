# Verification: the Workshop's menu, cards and narrow list (CHG-1078)

Verdict: proven, but for the look, which awaits the owner. Starting commit: `b241aad`.

The [redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 8, and the approved mockups of the Workshop: a plain menu column beside the section under its name, and on a phone a grouped list of sections.

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A wide window shows the menu column and the chosen section under its name and a line | mockup | proven |
| C2 | A narrow window opens on the grouped list; a row opens its section, named in the top bar; Back returns to the list, then to **More**; Reserves leaves the phone's Workshop for **More**, where it already stood | mockup | proven |
| C3 | The permissions are named in the top bar and Back returns to **Companions** | existing behaviour, review | proven |
| C4 | **More**'s computer row still opens **Remote access** | existing behaviour | proven |
| C5 | The settings themselves behave as before | existing behaviour | proven |
| C6 | Each row says how its section stands: providers ready, connectors connected, permissions, Realm, remote access | mockup | proven |
| C7 | The look of the menu, cards and list | mockup | awaiting human judgment |

## Evidence

- **Live**, desktop app with demo data at 1440×900 and 400×860: [live-checks.py](2026-12-26-redesign-workshop-frame/live-checks.py), 7 checks, all pass on the end state (C1 to C5). [Picture](2026-12-26-redesign-workshop-frame/workshop.jpg).
- **Shown able to fail**, live, on the starting commit: all 7 fail there. The fourth, fifth and seventh stop at a row or control the old narrow window does not have, and on the sixth the computer row does open **Remote access** there but the top bar reads **Workshop**. So for C3, C4 and C5 that run says nothing about the behaviour itself: C3 rests on its test and mutations, C4 on the live pass, C5 on the one switch the live check presses and the full suite.
- **Tests**: `workshopNotes.test.ts`, `phoneWorkshop.test.ts`, `phoneShell.test.ts`, `location.test.ts`, `settingsSections.test.ts`, `settingsParts.test.ts`; [23 mutations](2026-12-26-redesign-workshop-frame/mutations.py), each broken alone in a scratch worktree, all caught (C2, C3, C6). Nothing mounts `AppScreen`, so the choice between list and section is the live checks' alone.

## Regressions

| Check | Command | Result |
| --- | --- | --- |
| Full suite, before the tests added after reproduction (no source changed since) | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 721 files, 5783 tests pass; 5 files and 64 tests skipped. After them, `apps/app/test`: 332 files, 2513 tests pass, 4 skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `bun run build` in `apps/desktop` | pass |

## Reproduction

A fresh agent, from this record alone: live checks 7/7 on the end state and 0/7 on `b241aad`, the five test files and the 20 mutations there were then, types and lint all matched; it did not rerun the full suite or the build. It found the two row notes and the heading levels untested, which added tests and three mutations now cover (rerun by the author, 23/23), the starting-commit caveat short of the sixth check, and a stale spec line about the sidebar, both corrected.

## Review

One fresh reviewer, standards and specification. Fixed: a harness that never says whether it is signed in counted as not ready; the permissions were named **Companions** in a phone's top bar; a stale spec line and the app guide's way to Settings; every card title was a first-level heading; an icon left unused. Left as they are: Back from the computer row lands on the Workshop's list, its section's parent, not on **More**; a paired phone is not told whether remote access is on, the host refusing that read. The reviewer was not asked a second time.

## Files

Under `apps/app/src`: `shell/phoneWorkshop.tsx`, `shell/workshopNotes.ts`, `shell/appScreen.tsx`, `shell/location.ts`, `shell/phoneShell.ts`, `settings/settings.tsx`, `settings/settingsParts.tsx`, `settings/settingsSections.ts`, `ui/settingsIcons.tsx`, `settings/presetsCard.tsx` (the unset tier row's shorter value), and every card under `settings` that passed an icon; `packages/service/src/work/appGuideTopics.ts`; the tests; the conversation-panes specification and the changelog.

## After CodeRabbit's review of pull request 94

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C8 | A row whose read has failed says what its section holds, not what was read before | review | proven |
| C9 | The live check puts its switch back when a step after the press fails | review | proven |

- C8: the second case of `phoneWorkshop.test.ts`, and one more mutation (the old reading still said), caught. The mutations read by the screen were re-anchored; 24/24 caught in a scratch worktree of this end state. Not shown live: the demo host does not fail a read on demand.
- C9: the save check run with the reload after the press made to fail leaves the switch as it was; the check as it stood before leaves it changed.
- Full suite: 726 files, 5798 tests pass; 5 files and 64 tests skipped. Types pass, lint at the baseline, desktop build passes. Live checks 7/7 with this source. Rerun by the author only, no second agent for these two small fixes.
