# Proof: the History rows share one row that holds no button inside another (CHG-0985)

- **Verdict:** not proven (C6 failed, for the owner to decide; C5 unproven; C7 awaiting human judgment)
- **Work:** `ca0b9844`..working tree on `worktree/row-anatomy`
- **Agreement:** audit P5 as approved for this batch: one shared row with its buttons as siblings, no visible change to look or behaviour, a static-render test for nested buttons
- **Environment:** macOS (Darwin 25.6.0), Bun, Electron 45.5.0, react-native-web 0.21.4; the rows drawn by a harness with a fake client, not the running application
- **Date:** 2026-12-08

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | No button holds another on the quest, errand, Ritual, run and phone Outpost rows | agreement | proven |
| C2 | On the web the rows are drawn pixel for pixel as before: at rest, row hovered, buttons hovered, confirmations open | agreement | proven |
| C3 | Presses, including the row's padding and the empty fold place, and the keyboard's order do what they did | agreement | proven |
| C4 | Labels, the fold's name by state, and the disabled action are kept; the buttons' layer lets presses through and is indented as the row | agreement | proven |
| C5 | Android behaves as before with enabled buttons | agreement | unproven |
| C6 | A busy (disabled) Archive behaves as before | specifications review SPC-01 | failed |
| C7 | The rows look right in the running desktop app and on a phone | agreement | awaiting human judgment |

## Evidence

### C1: no button holds another

- **Check:** `bun run test apps/app/test/shell/rowAnatomy.test.ts`
- **Shown able to fail:** on `ca0b9844` (with `RitualLine` exported and the test copied over) the quest case and the Ritual case each count 2 nested buttons.
- **Result:** passes; the harness's React nesting warnings go from 2 to 0. The phone Outpost case guards unchanged code and passes before and after.
- **Reproduced:** see Reproduction.

### C2, C3: drawn and pressed as before

- **Check:** `build.ts`, `drive.cjs` and `compare.py` in [the folder](2026-12-08-row-anatomy/): the base and the change are each built and driven, then compared.
- **Shown able to fail:** on a copy, the row's `gap: 12` changed to 11 makes all six screenshots differ; removing the layer's `pointerEvents: "box-none"` changes what seven presses do.
- **Result:** six screenshots identical (a hovered button leaves its row unshaded, so those three equal the shot at rest, before and after), 43 element boxes identical, no press differs, same Tab order. [At rest](2026-12-08-row-anatomy/rows-at-rest.png), [with both confirmations](2026-12-08-row-anatomy/rows-with-confirmations.png).
- **Reproduced:** see Reproduction.

### C4: the shared row's properties

- **Check:** `bun run test apps/app/test/ui/listRow.test.ts apps/app/test/ui/listRowRules.test.ts apps/app/test/shell/rowAnatomy.test.ts`
- **Shown able to fail:** `mutate.py` makes seven mutations of a copy (layer swallows presses, layer not indented, action never disabled, fold names swapped, fold drawn with nothing to fold, fold always drawn, indent step changed) each fail at least one test.
- **Result:** 16 tests pass. Which callback each button calls is covered by C3's harness only.
- **Reproduced:** see Reproduction.

### C5: Android with enabled buttons

- **Check:** none run. The specifications review read React Native's touch dispatch and found the same behaviour; no device or emulator was used.

### C6: a busy Archive

- **Check:** the specifications reviewer drove both builds in Electron with `PreviewEnding` never answering.
- **Result:** hovering the busy button's icon shaded the row before and no longer does; a click on it does nothing, as before; the button's edge behaves as before. On Android, from source only: a tap on the icon opened the quest before and would now do nothing. Kept as it is for the owner to decide: the state lasts one request, and not opening a quest that is being archived is no loss.
- **Reproduced:** not rerun; the saved harness does not hold a request open.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| tests | `CI=1 bun run test` | not run | pass |
| typecheck | `bun run typecheck` | not run | pass |
| lint | `bun run check` | warnings in untouched files | pass, the same warnings |
| build | `bun run package` | not run | not run |

## Not proven

C5 needs an Android device or emulator. C6 failed and is the owner's to accept or reverse. C7 needs the owner's eye on the running app.

## Reproduce

From a checkout of `worktree/row-anatomy` with packages installed:

```sh
bun run test apps/app/test/ui/listRow.test.ts apps/app/test/ui/listRowRules.test.ts apps/app/test/shell/rowAnatomy.test.ts

proof=documentation/verification/2026-12-08-row-anatomy
out=$(mktemp -d)
git worktree add --detach .worktrees/row-anatomy-proof ca0b9844
setup=$PWD/.agents/worktree-setup.sh
(cd .worktrees/row-anatomy-proof && "$setup")
bun $proof/build.ts .worktrees/row-anatomy-proof "$out/before"
bun $proof/build.ts . "$out/after"
for state in before after; do env -u ELECTRON_RUN_AS_NODE node_modules/.bin/electron $proof/drive.cjs "$out/$state"; done
python3 $proof/compare.py "$out/before" "$out/after"

sed -i '' 's/^function RitualLine({/export function RitualLine({/' .worktrees/row-anatomy-proof/apps/app/src/shell/questListRows.tsx
cp apps/app/test/shell/rowAnatomy.test.ts .worktrees/row-anatomy-proof/apps/app/test/shell/
cp apps/app/test/fixtures/renderedButtons.ts .worktrees/row-anatomy-proof/apps/app/test/fixtures/
(cd .worktrees/row-anatomy-proof && bun run test apps/app/test/shell/rowAnatomy.test.ts)   # expected to fail
git worktree remove --force .worktrees/row-anatomy-proof

git worktree add --detach .worktrees/row-anatomy-mutate HEAD
(cd .worktrees/row-anatomy-mutate && "$setup")
python3 $proof/mutate.py .worktrees/row-anatomy-mutate   # each mutation is expected to fail a test
git worktree remove --force .worktrees/row-anatomy-mutate
```

Run it from the root of the checkout; the base worktree and its relative setup path assume the checkout can hold a `.worktrees/` folder of its own, which a linked worktree can.

## Reproduction

A fresh agent that had not seen the implementation ran the commands above from a clean shell on 2026-12-08: C1 to C4 matched, typecheck passed on 7 workspaces and `bun run check` showed only warnings in untouched files, and nothing was left behind.
It found three faults in this record, now corrected: the Ritual case was written as counting 1 nested button (it counts 2), the harness followed the machine's light appearance (`drive.cjs` now pins dark), and the mutations had no command (`mutate.py`).
The two harness mutations of C2 and C3 (the row's gap, and the layer's `pointerEvents`) are one-line edits that were run once and not reproduced.

## New files

`apps/app/test/ui/listRow.test.ts`, `apps/app/test/ui/listRowRules.test.ts`, `apps/app/test/shell/rowAnatomy.test.ts`, `apps/app/test/fixtures/renderedButtons.ts`, and the folder `documentation/verification/2026-12-08-row-anatomy/` (harness, `mutate.py`, two screenshots).
