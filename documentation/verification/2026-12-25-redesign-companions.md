# Verification: a thread's Companions tab as presets and an order of use (CHG-1076)

Verdict: proven, but for the look, which awaits the owner. Starting commit: `e9d4762` merged with the narrow header fix (`aee125d`).

The [redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 7, and the approved mockup: the presets as tiles, then the models in the order they take over, one row each.

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The presets are tiles side by side under **Presets**, each with its model count, the chosen one checked, a draft's count and **unsaved** shown | mockup | proven |
| C2 | Below, at every width, **Order of use** with the preset's name, then one card of rows: number, provider, model, and the harness, effort and account under it; **Primary** on the first; a name of 80 characters is cut short and leaves the heading whole | mockup, reproduction | proven |
| C3 | A row unfolds by a press or **Change**, folds by a press, and says to assistive technology whether it is unfolded | existing behaviour, review | proven |
| C4 | The row's menu moves and removes where the chain allows it, the unfolded row following its model; **Discard** restores | existing behaviour | proven |
| C5 | Nothing clips the line a dragged row draws above the first row and below the last | review | proven |
| C6 | A refused name, on **Rename** or **Save as new**, stays inside the column | found while checking | proven |
| C7 | The look of the tiles, rows and menu | mockup | awaiting human judgment |

## Evidence

- **Live**, desktop app with demo data: [live-checks.py](2026-12-25-redesign-companions/live-checks.py), 7 checks, all pass on the end state, no page error. [Picture of the tab](2026-12-25-redesign-companions/tab.jpg). Choosing a tile hands its models to the storefront's conversation; no saved preset was overwritten.
- **Shown able to fail**, live, on the starting commit: the first six checks of then were run there and five failed. The tiles, **Change** and menu checks fail because there is nothing of the kind, and so does the refused **Save as new** (it needs the menu); the refused **Rename** fails on the column pushed sideways.
- **Shown able to fail**, live, by breaking the end state: **Primary** on the last row, a press that only folds, a move that leaves the unfolded row behind, and the long name's styles removed fail their four checks; `overflow: "scroll"` on the rows' card fails the clipped-line check; the shrinking styles removed from `presetNameForm.tsx` and the editor's footer fail both refusal checks (those of `presetManagement.tsx` alone fail **Rename** only).
- **Tests**: `presetChain.test.ts`, `presetChooser.test.ts`, `companionPicker.test.ts`; [17 mutations](2026-12-25-redesign-companions/mutations.py), each broken alone in a scratch worktree, all caught (C1, C2, C4). No test mounts the open menu or lays a row out: those are the live checks'.

## Regressions

| Check | Command | Result |
| --- | --- | --- |
| Full suite | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 717 files, 5759 tests pass; 5 files and 64 tests skipped |
| App tests, after the long name's fix | `node node_modules/vitest/vitest.mjs run apps/app/test` | 327 files, 2488 tests pass; 4 skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `bun run build` in `apps/desktop` | pass |

## Review

One fresh reviewer, standards and specification. Fixed: the drag line clipped by the card; a row no longer said it was unfolded; a refused **Rename** still overflowed; stale spec sentences and a stale comment; the menu stayed open to the keyboard during a save; the row's name left out its second line; menu actions, the account and a draft's name had no test; a long second line is now two lines; the preset's name stands beside **Order of use**, so **Delete** reads as the preset's. Not fixed, for the accessibility batch: in every `ActionMenu` of the app, Enter runs an item and Space does not, and focus does not move into the list when it opens. The reviewer was not asked a second time.

## Files

Under `apps/app/src/editors`: `companionPicker.tsx`, `presetChain.ts`, `presetChainEditor.tsx`, `presetChainRows.tsx`, `presetChooser.tsx`, `presetEditor.tsx`, `presetManagement.tsx`, `presetNameForm.tsx`; `ui/actionMenu.tsx`; the three test files; the companion-presets and thread-panel specifications and the changelog.

## Reproduction

A second agent, with this record and no sight of the implementation, reran the live checks of then on the end state (6 of 6) and on the starting commit (5 fail), both breakages described then, the 17 mutations (all caught), typecheck and lint, with the same results. It did not rerun the full suite or the desktop build. It found:

- A preset name of 58 characters or more cut **Order of use** short, and an unbroken one pushed the column sideways. Fixed, with a check of its own.
- Six breakages that neither the tests nor the live checks saw (a press that only folds, the unfolded row left behind, **Primary** on the wrong row, rows numbered from 0, no provider mark, a menu usable during a save), and a clipped-line check that missed `overflow: "scroll"`. The live checks were tightened and shown to fail on the first two, **Primary** and the scroll. The numbers and the mark are asserted and were not broken on purpose. The menu during a save has no check.
- The demo's second and third rows read alike, so a move between them could not be seen; the check now changes the third first.

What was changed after the reproduction was run by the author only.
