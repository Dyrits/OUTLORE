# Proof: keyboard, screen reader names and narrow windows (CHG-1085)

- **Verdict:** unproven as a whole: C1 to C7 proven in the desktop window and the web build, C8 unproven (no Android build). No real screen reader was run.
- **Work:** working tree on `91d820b`, branch `iterate/redesign-finish`.
- **Agreement:** the [redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 10, and the faults the earlier batches' handoffs left for it.
- **Environment:** Linux cloud container. Electron over the Expo web build with demo data, driven over CDP on port 9377.
- **Date:** 2026-12-26

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A menu is named, takes the focus, moves with Up and Down, picks with Space and gives the focus back | handoff, audit | proven |
| C2 | Space presses tabs and checkboxes drawn as a `div` | audit | proven |
| C3 | Dialogs are named and give the focus back, also when opened from a menu | audit, found in review | proven |
| C4 | axe-core reports no serious or critical finding on four screens, label-content-name-mismatch aside | batch 10 | proven |
| C5 | At 320px nothing on Providers or Remote access passes the edge | handoff | proven |
| C6 | On a phone's width the model panel takes the whole window | handoff | proven |
| C7 | The Inbox preview has the room left by a 380px list | handoff, found while checking | proven |
| C8 | On Android the phone's model panel starts below the status bar | found in review | unproven: no Android build |

## Evidence

- **Tests:** `node node_modules/vitest/vitest.mjs run apps/app`, 350 files, 2590 pass, 4 skipped.
- **Shown able to fail:** [mutations.py](2026-12-26-redesign-finish/mutations.py), 8 mutations of the key, focus, backdrop and naming logic, each broken alone in a worktree with its own `bun install`, all caught.
- **Live:** [live-checks.py](2026-12-26-redesign-finish/live-checks.py), 9 checks, all pass. On `2236f4d`, the batch's starting code, 8 fail; the status checkbox already worked there. On the end state with `useWidgetSpace()` removed from `App.tsx`, the menu, tab and checkbox checks fail (C1, C2).
- **Picture:** [screens.jpg](2026-12-26-redesign-finish/screens.jpg): the Inbox, the phone's model panel and Providers at 320px.

## Accessibility audit

axe-core 4.14.1, injected into the running app by [sweep.py](2026-12-26-redesign-finish/sweep.py), over the channel, a quest, the Inbox, Lore, Reserves, the Archive, an Outpost and its menu, New quest, search, both creation dialogs, every Workshop section and nine phone screens.

| Finding (elements, summed over screens) | Before (31 screens) | After (32 screens) |
| --- | --- | --- |
| Critical: missing `aria-checked`, a list without list items | 8 | 0 |
| Serious: unnamed dialogs and fields, names on elements that cannot bear one | 52 | 0 |
| Serious: color contrast | 1 (a hover) | 0 (one found on a selected sidebar row, fixed) |
| Serious: label-content-name-mismatch | 207 | 238 (see below; rows vary with the demo's data) |
| Moderate: content outside a landmark | 446 | 23 (the sidebar's resize handle) |
| Moderate: no level-one heading | 27 | 28 (left) |

The mismatches left are names that carry the visible words with other punctuation or in another order than the row draws them, such as a row's title, state and age joined by commas, or a connector's "name, Add". They were judged acceptable, not tested with voice control.

Checked by keyboard in the running app: menus, tabs, checkboxes, New Outpost, Rename quest, and where the focus starts in New Realm and Quick open. The live checks close New Realm with a press outside it.

Not checked: any screen reader, TalkBack and the Android app, zoom beyond the 320px width, and the other three themes' contrast. The edges between panes cannot be dragged from the keyboard.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Full suite | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 740 files, 5861 tests pass; 5 files and 64 tests skipped. One service test (`museProviderHarness`, interrupt mid-approval) passed on its retry; the batch does not touch the service |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `cd apps/desktop && bun run build` | pass |

## Review

A second agent, with fresh context, reviewed the diff on repository standards and behaviour and reported three findings:

- The phone's model panel would sit under Android's status bar: fixed (`statusBarInset`).
- Closing "Rename quest" left the focus on the page: reproduced, fixed, and covered by a live check.
- `App.tsx`, `chronicleActivity.tsx` and `wideShell.tsx`, already past 256 lines, grew by two lines each: left, well under the 512 limit.

## Reproduction

A second agent, from this record alone, matched C1 to C7: live checks 9/9 on the end state, 1/9 on `2236f4d`, 6/9 without `useWidgetSpace()`; 350 test files with 2590 passing; 8/8 mutations; types and lint. It closed New Realm with Escape and Quick open by hand, and the focus returned. It did not rerun the full suite or the build. C8 needs an Android build.

It noted that the live checks are narrower than the claims: C1 does not press Up, C5 measures buttons' right edge only, C6 the panel's place and one line, and C7 a preview wider than 700px. It tried Up and all visible elements at 320px by hand, with no difference. It could not compare the audit table's counts, which had no script then.

## After review

The check scripts changed after CodeRabbit's review: they exit nonzero when a check fails or a mutation is not caught, `mutations.py` refuses the main checkout and puts the source back when terminated. Rerun in a scratch worktree with its own `bun install`: 8 of 8 mutations caught. The live checks were not rerun. `sweep.py` now exits nonzero when it skips a screen, also not rerun.

## After review

Starting point `262f045`. Each claim comes from CodeRabbit's review of PR 101.

| Claim | Check | Shown able to fail | Verdict |
| --- | --- | --- | --- |
| F1: an answer given in the owner's words says on web that it was chosen | `choiceBubbleViews.test.ts` | fails on `262f045`; 1 mutation | proven |
| F2: a phone's screen reader is told which model is chosen | `companionBody.test.ts`, which writes out `accessibilityState` | fails on `262f045`; 1 mutation. No phone or screen reader was run | proven for the prop, not heard on a phone |
| F3: the "Choose folder…" button is not a toggle | `outpostChooser.test.ts` | fails on `262f045`; 1 mutation | proven |
| F4: desktop Quick open has a named button that closes it | `quickOpen.test.ts`; in the running demo, Tab reaches it and Enter closes the window | fails on `262f045`; 1 mutation | proven; how the "Esc" button looks awaits the owner |
| F5: a New Outpost flow ended from an archived Outpost's recovery gives the focus back to what opened it | `newOutpostModal.test.ts` | fails on `262f045`; 1 mutation. Not run in the demo | proven in the test |
| F6: `live-checks.py` leaves the thread's permissions as it found them | on a demo thread set to Auto, the menu check run alone | the script at `262f045` leaves "Default permissions (Auto)", this one leaves "Auto" | proven |
| F7: `mutations.py` refuses a main checkout, one with a separate Git directory included | run on the checkout and on `git init --separate-git-dir` | the old test, `.git` is a directory, admits the second | proven |

- **Not taken:** kebab-case names for the new utility files. The files around them are camelCase.
- **Also seen, not changed:** cancelling the recovery returns to the form without putting the focus back on the control it left; the dialog takes the focus.
- **Regressions**, on these changes applied to the top of the stack (`iterate/redesign-pictures`): full suite 5877 passed, 64 skipped; typecheck passes; `bun run check` at its baseline (6 warnings, 1 info); desktop build passes.
- **Live:** `live-checks.py` 9 of 9 on the seeded demo with these changes.
- **Reproduction:** `mutations.py`, 13 of 13 caught, in a fresh worktree with its own `bun install`. No second agent reran it.
