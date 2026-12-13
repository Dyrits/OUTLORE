# Proof: one place for the window's layers and one for the sidebar's stance (architecture batch 5)

`shell/windowLayers.ts` says which of the window's layers are mounted, shown or parked, `shell/chronicleJump.ts` says when a jump holds, `shell/columns/sidebarStance.ts` says where the sidebar stands, and `foundation/windowWidths.ts` holds the width classes. What the window draws is unchanged.

- **Date:** 2026-12-11
- **Starting commit:** `a811a3dd` (batch 4's tip)
- **End state:** the commit that last changes this record
- **Agreement:** CHG-1009, CHG-1010; candidates 5 and 6 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html)
- **Environment:** macOS (Darwin 25.6.0), the app's tests; screens are rendered in tests with their parts replaced by probes
- **Overall verdict:** proven by tests. The live app was not run.

## Claims

Each claim is shown able to fail by a mutation of the end state. The counts are the failing tests among the app's tests as committed (2,153), then with the screen tests added (2,160).

| | Claim | Mutation | Failing | Verdict |
| --- | --- | --- | --- | --- |
| C1 | A Ritual form parks the wide window's columns | `form-wide` | 1, 2 | proven |
| C2 | A place opened over a channel or Home covers the wide window | `place-wide` | 2, 4 | proven |
| C3 | The New errand starter parks the quest beneath it | `starter` | 1, 2 | proven |
| C4 | A Ritual form parks the narrow window's channel | `form-channel` | 1, 2 | proven |
| C5 | The quest the Workshop returns to stays mounted | `parked-quest` | 4, 5 | proven |
| C6 | A parked layer is out of sight | `parking` | 0, 2 | proven by the screen tests only |
| C7 | A jump is forgotten once the owner leaves its conversation | `jump-left` | 1, 2 | proven |
| C8 | A quest opened on its errands does not show a jump's target | `jump-errands` | 2, 2 | proven |
| C9 | The Ritual form is among what covers the narrow window | `cover-order` | 3, 3 | proven |
| C10 | The Workshop is not open under a quest | `workshop` | 1, 1 | proven |
| C11 | A pinned sidebar stands on the side the owner chose | `pinned-side` | 1, 1 | proven |
| C12 | Below the dock width the sidebar floats | `tucked` | 1, 1 | proven |
| C13 | In overlay mode the sidebar's key pins it | `hotkey` | 1, 1 | proven |
| C14 | A sidebar in the frame is drawn at the column plan's width | `frame-width` | 1, 1 | proven |

## Evidence

[`reproduce.sh`](2026-12-11-window-composition/reproduce.sh) runs every check; [`mutate.py`](2026-12-11-window-composition/mutate.py) holds the mutations.

- **Same drawing:** [`windowTrace.test.ts`](2026-12-11-window-composition/windowTrace.test.ts) writes down what the wide and narrow windows mount, show and park, with their props, across the window's destinations. The 18,060 lines are identical before and after.
- **Screen tests:** [`screens/`](2026-12-11-window-composition/screens/) holds 7 tests of what each window draws, written before the code moved. They replace modules to see what mounts, which the [conventions](../conventions.md) rule out for the repository's tests, so they are kept here and copied in to run.
- **Reviews:** two fresh agents reviewed the change against the repository's standards and against the old behavior, then rechecked the fixes. The behavior review found no difference.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | 5,377 passed (batch 4 record) | 653 files passed, 4 skipped; 5,406 tests passed, 28 skipped |
| Types | `bun run typecheck` | no errors | no errors |
| Lint | `bunx biome check .` | 6 warnings, 1 info | 6 warnings, 1 info |

## Not proven

- Nothing was run in the live app, and no layout or pixel was checked.
- Parking a layer has no test in the repository (C6).
- The audit's candidates are met in part. The order of the narrow window's covers is still said in two modules: `windowLayers.ts` for what is drawn and `phoneShell.ts` for what closes first. The window's geometry has no single record: widths, sidebar stance and column plan are three modules.

## Reproduce

From the repository root:

```sh
git worktree add --detach .worktrees/batch-5-proof HEAD
cd .worktrees/batch-5-proof
sh .agents/worktree-setup.sh
sh documentation/verification/2026-12-11-window-composition/reproduce.sh
```

## Reproduction

Run on 2026-12-11 with `reproduce.sh` in a fresh worktree of the end state's code, which gave the figures above. The script was not rerun by a second agent.

Rerun on 2026-12-13 on batch 5's merged code (`fa29163b`), with the script now also stopping on a failing unbroken run or differing traces: same figures.

## New files

`mutate.py`, `reproduce.sh`, `windowTrace.test.ts` and `screens/` beside this record; the other tests are committed with the work.
