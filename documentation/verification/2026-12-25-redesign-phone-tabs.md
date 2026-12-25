# Proof: the phone has four tabs

- **Verdict:** not proven: the behaviour claims are proven; the look awaits the owner's judgment, the macOS title bar room was not observed, and no Android device or packaged app was run
- **Work:** working tree on 1b7ab50 (CHG-1070)
- **Agreement:** the owner's approval of the mockups (CHG-1068) and [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 5; [the phone's tabs](../capabilities/conversation-panes/specifications.md#the-phones-tabs)
- **Environment:** Linux cloud container, Electron under xvfb showing the Expo web server (`CI=1`, so restarted after each change), emulated at 400 by 860 for the phone and 1440 by 900 for the wide window, the fake harness with scripted demo data
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| A1 | Inbox, Outposts, Quests and More stand on each one's first screen, the pressed one selected, with no Back | plan | proven |
| A2 | The Inbox tab says how many items wait | mockups | proven |
| A3 | An Outpost's channel lights Outposts, and Back returns to the list | specification | proven |
| A4 | A quest opened from Quests lights Quests, and Back returns with the search and grouping kept | specification, review finding | proven |
| A5 | Lore keeps the tabs under More, the Workshop hides them, and Back returns to More | specification | proven |
| A6 | An errand opened from the Inbox lights Inbox; Back goes to its quest, then to the Inbox | specification | proven |
| A7 | An Inbox row that names a quest shows the quest, whatever errand was last on show | review finding | proven by test only |
| A8 | A quest opened from the Archive lights More and goes back to the Archive | review finding | proven by test only |
| A9 | A window widened on one of the phone's lists shows the wide window's columns, with no island around them | review finding | proven |
| A10 | New quest asks for an Outpost or the Borderlands | plan | proven |
| A11 | The Realm row opens the Realm sheet with Add a Realm, and an Outpost has its menu | plan | proven |
| A12 | A wide window keeps its sidebar and has no phone tabs | owner's goal | proven |
| A13 | The Inbox's Search opens Quick open, which names the Inbox | plan | proven |
| A14 | The Realm row says when another Realm needs the owner; Rituals are not listed as quests; Inbox rows name their Outpost | specification | proven by test only |
| A15 | A narrow macOS window leaves room for the traffic lights | review finding | unproven: no macOS here |
| A16 | The look | owner's request | awaiting human judgment |

## Evidence

"Live" is [live-checks.py](2026-12-25-redesign-phone-tabs/live-checks.py) on the running app. [Pictures](2026-12-25-redesign-phone-tabs/phone.jpg): the four tabs, a channel, a quest, an errand, the two sheets and the search.

### A1 to A6, A9 to A13: live

- **Check:** `python3 documentation/verification/2026-12-25-redesign-phone-tabs/live-checks.py`, with the app on `:9377`.
- **Result:** eleven `PASS` lines and no console error. A6 uses up an unread errand, so each run needs one.
- **Shown able to fail:** on the starting code (1b7ab50), ten lines print `FAIL` (there are no tabs to press); A12 passes, as it describes what is kept. With the tab's count one too high, A2 prints `FAIL`.
- **A9's island** is not visible to the script, which sees the columns and the missing tabs; the test below covers it.

### A2, A7, A8, A9, A14: by test

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/shell`.
- **Shown able to fail:** `python3 documentation/verification/2026-12-25-redesign-phone-tabs/mutations.py <scratch worktree>` breaks eight behaviours one at a time and prints `CAUGHT` for each: the island around phone lists, the Inbox row's quest, both halves of the Archive return, the Borderlands' name, the Realm row's note, Rituals in Quests, and the Inbox tab's count.

## Review

One fresh-context reviewer read the diff on standards and specification. It found two bugs (widening on a phone list, an Inbox row reopening the last errand), and smaller points: the Archive return, a duplicate key, code left unused by the removals, a specification line and the macOS title bar. All were fixed before these checks. Left as they are: on a phone, search opens from the Inbox only, there is no list of running errands, and the Chronicle's attention filters are replaced by the Inbox's.

## Reproduction

A fresh-context agent reran the live checks, the mutations, the tests, the typecheck, the linter and the desktop build from this file.

- **Matched:** eleven `PASS` lines, eight `CAUGHT`, the 702 files and 5658 tests, the typecheck, the lint counts and the build.
- **Weaknesses it found, then fixed:** A2 did not compare the tab's number with the rows, A6 did not check which quest Back reached, and A11 did not open the Outpost's menu. All three checks now do, and the script was rerun by the author: eleven `PASS` lines. Because the errand check now reads what it opens, it runs before the other checks that open the quest.
- **Weakness left:** A9 is checked live from the Quests list only; the test covers all three lists.
- **Not rerun by it:** the run on the starting code.

## Regressions

- The whole suite (`ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run`): 702 files and 5658 tests pass, 5 files and 64 tests skipped.
- `bun run typecheck` passes; `bun run check` reports the six warnings and one note it reported before, none in files this work touches; the desktop build passes.

## Not proven

- The look (A16).
- The macOS title bar room (A15).
- Android: the hardware Back button, the sheets and touch targets; a packaged app; a real harness; a second Realm on screen; a second paired computer.
- On a phone, Quick open still lists its actions in a short box, as before this work.

## Reproduce

1. Start the app as [the recording guide](../readme/recording/README.md) describes, with the fake harness, and the data the head of `live-checks.py` names. The check drives an Electron window, so start the desktop app with `--remote-debugging-port=9377`.
2. Run the commands above. `mutations.py` edits the worktree it is given and restores each file, so give it a scratch one.

## New files

`documentation/verification/2026-12-25-redesign-phone-tabs.md` and its folder (`live-checks.py`, `mutations.py`, `phone.jpg`).
