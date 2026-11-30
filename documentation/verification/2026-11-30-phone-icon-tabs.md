# Proof: the phone bar's quest and errand icons and the pane icon tabs

- **Verdict:** not proven (the bar's icon choice is proven; how the tab bar looks and unfolds awaits the owner)
- **Work:** working tree on `0e17173d` (branch `feat/phone-icon-tabs`)
- **Agreement:** the owner's request and answers in the thread (2026-11-30), CHG-0797, the phone's bar paragraphs of [conversation-panes specifications](../capabilities/conversation-panes/specifications.md)
- **Environment:** macOS 27.2, Bun 1.x (`bun --version` at run time), Vitest and `tsc` of `apps/app`; no phone, simulator or browser was started
- **Date:** 2026-11-30

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The Quests tab is crossed swords until a quest is chosen and then the single sword; the Errands tab is the three branches until an errand is chosen and then the single branch | request, CHG-0797 | proven |
| C2 | The gold dot on the Quests tab is gone | request, Q1 | proven |
| C3 | The desktop notch still draws the three-branch mark, from the path it now shares | diff of `paneStrip.tsx` | proven (typecheck only: the path is the same string) |
| C4 | On a phone the pane tabs are an edge-to-edge icon bar whose selected tab unfolds its name, scrolls into view and has no boxed track or scrollbar | request, Q2, comment | awaiting human judgment |
| C5 | The desktop keeps the segmented control | Q3 | awaiting human judgment |

## Evidence

### C1: the bar's icons follow the selection

- **Check:** `cd apps/app && bunx vitest run test/shell/phoneSelection.test.ts` (the new `drawing the bar's tabs` describe, three tests of `barIconsOf`; `phoneBar.tsx` draws `icons.quests` and `icons.errands`).
- **Shown able to fail:** mutation: `barIconsOf` was changed to return `"swords"` for a chosen quest; two tests failed (`draws the quest's single sword…`, `draws the errand's single branch…`), and the file was restored from a copy. The mutation ran in the working checkout, not a separate worktree, and `git diff` after the restore matched the state before.
- **Result:** 22 passed unmutated; 2 failed mutated.
- **Reproduced:** by the same author, from a clean shell; match. No fresh-context reader was available.

### C2: no gold dot

- **Check:** `grep -n "dot" apps/app/src/shell/phoneBar.tsx` prints nothing; `git show HEAD:apps/app/src/shell/phoneBar.tsx | grep -c "local.dot"` printed 1 at the starting commit.
- **Shown able to fail:** the same grep finds the dot at the starting commit.
- **Reproduced:** match.

### C3: the notch's mark

- **Check:** `cd apps/app && bunx tsc --noEmit` (exit 0): `paneStrip.tsx` imports `errandsIconPath`; the string is the one the notch drew inline.
- **Shown able to fail:** the typecheck fails for a missing export; the drawing itself is unobserved.

### C4, C5: awaiting human judgment

No window was run. Look at a phone or a window narrower than the phone breakpoint with a channel, a quest and an errand open: the unfolding of the selected tab, the icons for Missives (bubble), History (clock) and Quests (crossed swords), the scroll into view with six tabs on a narrow screen, and that a desktop window still shows the segmented control.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Biome | `bunx biome check apps/app documentation` | pass, 4 warnings | pass, 4 warnings (none in changed files) |
| Typecheck | `cd apps/app && bunx tsc --noEmit` | not run | pass |
| Tests | `cd apps/app && CI=1 bunx vitest run` | 1 file failed (`test/editors/presetChooser.test.ts`, a parse failure), 136 passed | the same 1 file failed, 136 passed, 1,148 tests passed, 6 skipped |

The `presetChooser.test.ts` parse failure is pre-existing: it fails the same way with this work stashed. It is not caused by this work and is not excused here.

## Not proven

C4 and C5: appearance and feel need the owner's eye. A component test of the tab bar was not written.

## Reproduce

```sh
cd apps/app
bunx vitest run test/shell/phoneSelection.test.ts
bunx tsc --noEmit
CI=1 bunx vitest run
grep -n "dot" src/shell/phoneBar.tsx
```

## New files

The `drawing the bar's tabs` tests in `apps/app/test/shell/phoneSelection.test.ts`, and this file.
