# Proof: a phone's quest screen has room for its title

- **Verdict:** not proven: the behaviour claims are proven; the look awaits the owner's judgment, and no Android device or packaged app was run
- **Work:** working tree on 5213e1a (CHG-1069)
- **Agreement:** the owner's approval of the mockups (CHG-1068) and [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 5
- **Environment:** Linux cloud container, Electron under xvfb showing the Expo web server (`CI=1`, so restarted after each change), emulated at 400 by 860 for the phone and 1440 by 900 for the wide window, the fake harness with scripted demo data
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A quest's top bar is Back, the title with its state and place, Mark as done and a menu, none over the title | plan | proven |
| C2 | The menu holds Archive, New quest, New errand and the answers switch, inside the window | plan | proven |
| C3 | Details opens the quest's panel; Companions opens a sheet that closes | plan | proven |
| C4 | A new errand says whose it is and is counted on its chip | plan | proven |
| C5 | Back goes from an errand to its quest and from the quest to its Outpost; the errands sheet opens an errand | plan, review finding | proven |
| C6 | Allow once and Deny share a row with Always allow under them, and Allow once allows | mockups | proven |
| C7 | A wide window keeps its quest header, with no chips | owner's goal | proven |
| C8 | Which actions each kind of thread offers: an errand, an empty quest, an archived one, a Ritual, an ending under way | review finding | proven by test only |
| C9 | The look | owner's request | awaiting human judgment |

## Evidence

"Live" is [live-checks.py](2026-12-25-redesign-phone-quest/live-checks.py) on the running app. [Pictures](2026-12-25-redesign-phone-quest/phone.jpg): an approval, the errands sheet, the approval in the dark.

### C1 to C7: live

- **Check:** `python3 documentation/verification/2026-12-25-redesign-phone-quest/live-checks.py`, with the app on `:9377`.
- **Result:** seven `PASS` lines.
- **Shown able to fail:**
  - Starting code (5213e1a): `FAIL` for C1 (six buttons, no Back, no state line), C2, C3, C4, C5 and C6; C7 passes, as it describes what is kept.
  - Four changes at once: a Back button that does nothing failed C5; Allow once sending a denial failed C6; the menu placed at its narrower default width failed C2 (outside the window); chips drawn at every width left C7 passing, since a wide window draws its quest another way.
  - `threadPaneHeader.tsx` without the wide header's Archive button: `FAIL C7`.

### C8: by test

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/conversation/questActionRules.test.ts apps/app/test/conversation/questHeadingRules.test.ts`.
- **Shown able to fail:** neither file loads on the starting code, which has none of these functions.

## Reproduction

A fresh-context agent reran the live checks, the unit tests, the whole suite, the typecheck and the linter from this file.

- **Matched:** the seven `PASS` lines, the 12 unit tests, the 705 files and 5705 tests, and the typecheck.
- **Weaknesses it found, then fixed:** C7 could not see Back on a wide window when the Companions chip was absent, and the script exited 0 on a failure. Both are fixed and the checks were rerun by the author: seven `PASS` lines.
- **Weaknesses left:** C6 presses neither Deny nor Always allow (both keep their handlers, which `questionActions.test.ts` covers for Deny only). C2 does not press Archive, New quest or the answers switch. C1 compares positions across, not down. C8 takes what a thread may start as given.
- **Not rerun by it:** the runs on the starting code, the changed-code runs and the desktop build.

## Regressions

- The whole suite with `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run`: 705 files and 5705 tests pass, 5 files and 64 tests skipped.
- `bun run typecheck` passes; the desktop build passes; `bun run check` reports warnings in files this work does not touch, and no error.

## Not proven

- The look (C9).
- Android: the hardware Back button, the sheets' slide and touch targets; a narrow Ritual's quest; a packaged app; a real harness.

## Reproduce

1. Start the app as [the recording guide](../readme/recording/README.md) describes, with the fake harness, an Outpost named "storefront" with a quest "Fix checkout rounding" that has a message. The check drives an Electron window, so start the desktop app with `--remote-debugging-port=9377`. Each run adds an errand to the quest.
2. Run the commands above.

## New files

`documentation/verification/2026-12-25-redesign-phone-quest.md` and its folder (`live-checks.py`, `phone.jpg`).
