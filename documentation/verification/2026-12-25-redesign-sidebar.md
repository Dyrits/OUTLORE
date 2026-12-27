# Proof: the sidebar names its pages and shows each quest's age

- **Verdict:** not proven: the behaviour claims are proven; the look awaits the owner's judgment, and no Android device or packaged app was run
- **Work:** working tree on d4feaa3 (CHG-1067)
- **Agreement:** the owner's approval of the mockups (CHG-1068) and [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 4
- **Environment:** Linux cloud container, Electron under xvfb showing the Expo web server (`CI=1`, so restarted after each change), the fake harness with scripted demo data, window 1440 by 900
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | Search, Inbox, Lore, Reserves and Archive are named rows, over a bar with the Workshop by name and New Realm | plan | proven |
| C2 | Each page row opens its page and alone is marked | plan | proven |
| C3 | A quest on show leaves no page row marked | review finding | proven |
| C4 | The switch reads Tree and Status, and both views still work | plan | proven |
| C5 | A quest row ends with its age and is named with it | plan, review finding | proven for ages; "needs you" by test only |
| C6 | A dashed trail runs through the quests' marks and ends at the last | plan | proven on the web |
| C7 | The Search row still opens Quick open | owner's goal | proven |
| C8 | The Workshop button still opens the Workshop | owner's goal | proven |
| C9 | A row's age keeps up while the app is left alone | review finding | proven |
| C10 | The floating sidebar puts itself away before it opens Reserves or Lore | owner's goal | proven by test only |
| C11 | The look | owner's request | awaiting human judgment |

## Evidence

"Live" is [live-checks.py](2026-12-25-redesign-sidebar/live-checks.py) on the running app. Pictures: [light](2026-12-25-redesign-sidebar/desktop.jpg), [dark](2026-12-25-redesign-sidebar/dark.jpg).

### C1 to C9: live

- **Check:** `python3 documentation/verification/2026-12-25-redesign-sidebar/live-checks.py`, with the app on `:9377`.
- **Result:** nine `PASS` lines (C1, C4, C2, C3, C5, C6, C7, C8, C9).
- **Shown able to fail:**
  - Starting code (d4feaa3): `FAIL` for C1 (no Reserves, Lore at the bottom), C2, C3 and C4 (no Tree tab), C5, C6 (no trail) and C9.
  - `wideShell.tsx` with `openPage: sidebarPageOf(location.place)`: `FAIL C3` (`['Reserves']`).
  - `useMinuteNow.ts` with an interval that does nothing: `FAIL C9`.
  - `sidebarNav.tsx` with a Search row that does nothing: `FAIL C7`; `bottomBar.tsx` likewise for the Workshop: `FAIL C8`. Both pass on the starting code, which already did these two things.

### C5, C10: by test

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/shell/sidebarNotes.test.ts` (10 tests): the short ages, "needs you" for a quest in Attention, the row that stands for each place, and the floating sidebar closing first.
- **Shown able to fail:** the file does not load on the starting code, which has none of these functions.
- **Limit:** the demo data has no quest in Attention, and the floating sidebar was not driven on screen.

## Reproduction

A fresh-context agent reran the live checks and the unit test from this file.

- **Matched:** the nine `PASS` lines, the 10 unit tests, and one mutation (the `wideShell.tsx` one), which failed C3 alone with `['Reserves']`.
- **Weaknesses it found, then fixed:** C2 did not open the Inbox and told Lore and the Archive by words the sidebar also holds; C9 would have passed had the row vanished; the steps to reproduce asked for one quest where the trail needs two. The script was rerun by the author after the fix: nine `PASS` lines.
- **Not rerun by it:** the runs on the starting code, the other mutations, and the regressions below.

## Regressions

- The whole suite with `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run`: 703 files and 5690 tests pass, 5 files and 64 tests skipped.
- `bun run typecheck` passes; the desktop build passes.
- `bun run check` reports warnings in files this work does not touch, and no error. After the full run it asked for `App.tsx`'s attributes to be sorted, which changes no behaviour.

## Not proven

- The look (C11).
- Android: the sidebar shows only on a wide window, and no tablet was run.
- A packaged app, a real harness, a Realm with many Outposts, and errands unfolded beside the trail.

## Reproduce

1. Start the app as [the recording guide](../readme/recording/README.md) describes, with the fake harness, an Outpost named "storefront" with two quests or more, one of them "Fix checkout rounding". The check drives an Electron window, so start the desktop app with `--remote-debugging-port=9377`.
2. Run the two commands above.

## New files

`documentation/verification/2026-12-25-redesign-sidebar.md` and its folder (`live-checks.py`, `desktop.jpg`, `dark.jpg`).
