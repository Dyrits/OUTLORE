# Proof: Lore and the Archive as pages of rows (CHG-1082)

- **Verdict:** proven, with appearance awaiting the owner's eye
- **Work:** working tree on 2a609b1 (branch iterate/redesign-pages-lore)
- **Agreement:** the mockups Lore, PLore and Archive the owner approved on 2026-12-25; documentation/art-direction/2026-12-25-interface-redesign.md, batch 9; the scoped-intel and mission-tracking specifications
- **Environment:** Linux cloud container, Bun, Vitest through the repository's Electron; the demo app (Expo web in Electron, fake harnesses) driven over CDP
- **Date:** 2026-12-26

## Claims

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | Both pages say what they hold, and Lore offers its scopes as one segmented control | proven |
| C2 | A lore row shows its kind apart on a wide window, and Edit, Pin, Restore, History and Delete are in its menu | proven |
| C3 | An edit under way keeps what was typed | proven |
| C4 | An archived quest is a row that opens it and reopens it | proven |
| C5 | An archived Realm is erased only after a second step, and can be restored under a new name | proven |
| C6 | On a 360px phone the scopes, a row's menu, the Archive's tabs and Reopen stay on screen | proven |
| C7 | The pages look like the mockups (`pages.jpg`) | awaiting human judgment |

## Evidence

### C1, C2, C4 and C6

- **Check:** `live-checks.py` against the demo app (6 checks); `test/lore/loreEntryRow.test.ts`, `test/lore/loreActions.test.ts`, `test/shell/archivedWork.test.ts`
- **Shown able to fail:** on 2a609b1 five live checks fail; "History lists by day, without the search" passes there too, as that behaviour is kept. With the narrow scope row forced to 500px, the check of the scopes on a 360px phone fails. `mutations.py` catches "kind left off a wide row", "Delete sends nothing", "quest row opens nothing" and "Reopen sends nothing"
- **Result:** 6 of 6 pass

### C3 and C5

- **Check:** "keeps what was typed when Edit is chosen again" in `loreEntryRow.test.ts`; the Realm tests in `archivedWork.test.ts`
- **Shown able to fail:** mutations "Edit again drops what was typed", "erase asks nothing", "erase skips the second step" and "new name not sent"
- **Result:** pass

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | not run | pass: 734 files, 5821 tests (5 files, 64 tests skipped); one service test, `harnessTools.test.ts`, which this work does not touch, passed on its retry |
| Typecheck | `bun run typecheck` | not run | pass |
| Lint | `bun run check` | 6 warnings, 1 info | 6 warnings, 1 info |
| Build | `cd apps/desktop && bun run build` | not run | pass |

## Not proven

The demo has no archived Outpost, no archived Realm, no deleted or dormant lore, and no lore proposal or change awaiting approval: those rows are covered by tests or unchanged code, not seen. An Outpost's and a quest's lore panels were not driven. Lore's gauge and error now scroll with the page instead of staying above it. Native phones were not run.

C7 needs the owner.

## Reproduce

```sh
node node_modules/vitest/vitest.mjs run apps/app
# From a scratch worktree with its own `bun install`, as it rewrites sources:
python3 documentation/verification/2026-12-26-redesign-lore-archive/mutations.py
bun run typecheck && bun run check
# With the demo app open, its debugger on port 9377, holding a lore entry and an archived quest:
python3 documentation/verification/2026-12-26-redesign-lore-archive/live-checks.py
```

## Reproduction

A fresh subagent reran the commands: app tests (2550 passed), 7 of 7 mutations, typecheck, lint and 6 of 6 live checks, all matching, with the tree unchanged. It noted that no mutation erased without the second step and none broke the layout: "erase skips the second step" (caught) and the 500px probe were added and run here, after that reproduction. The live phone checks measure horizontal fit only, the first row's menu and the History tab.

## New files

`apps/app/src/shell/archiveHistory.tsx`, `archiveStyles.ts`, `archivedWork.tsx`, `apps/app/src/ui/cardRows.tsx`, `pageHeading.tsx`, `apps/app/test/lore/loreEntryRow.test.ts`, `apps/app/test/shell/archivedWork.test.ts`, and the folder `documentation/verification/2026-12-26-redesign-lore-archive/`.

## After review

The check scripts changed after CodeRabbit's review: they exit nonzero when a check fails or a mutation is not caught, `mutations.py` refuses the main checkout and puts the source back when terminated. Rerun in a scratch worktree with its own `bun install`: 8 of 8 mutations caught. The live checks were not rerun.
