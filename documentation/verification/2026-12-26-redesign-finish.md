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
