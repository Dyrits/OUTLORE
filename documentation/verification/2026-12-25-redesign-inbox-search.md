# Proof: the Inbox and Quick open say more at a glance

- **Verdict:** not proven: the behaviour claims are proven but for one, the highlight kept in the open palette was not observed running, and the look awaits the owner's judgment
- **Work:** working tree on 92f876a (CHG-1071)
- **Agreement:** the owner's approval of the mockups and [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 6; [the realm specification](../capabilities/realm-workspaces/specifications.md), Inbox and Quick open
- **Environment:** Linux cloud container, Electron under xvfb showing the Expo web server (`CI=1`, so restarted after each change), 400 by 860 for the phone and 1440 by 900 for the wide window, the fake harness with scripted demo data
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| B1 | Each Inbox row shows what it asks or says: a question, a failure, an unread message; the host sends the start of those words | mockups | proven |
| B2 | The desktop Inbox filters by All, Needs you and Unread | mockups | proven |
| B3 | The preview's button names what it opens, the Borderlands by their name | mockups, review finding | proven (the Borderlands by test only) |
| B4 | The phone's rows leave the Outpost out | mockups | proven |
| B5 | Quick open lists first up to five quests of the Realm that wait or failed | plan, review finding | proven (the five by test only) |
| B6 | Enter opens the first of them | specification | proven |
| B7 | A window names the keys and has no footer; a narrow window names none, fills the screen and has rows of 44 or more | mockups | proven |
| B8 | Backticks inside a sentence do not cut a row's words | review finding | proven by test only |
| B9 | The highlight stays on its row when a quest starts needing the owner while the field is empty | review finding | unproven: the rule is tested, the open palette was not observed |
| B10 | An older host's row, with no words, says why it waits | compatibility | proven by test only |
| B11 | The look | owner's request | awaiting human judgment |

## Evidence

"Live" is [live-checks.py](2026-12-25-redesign-inbox-search/live-checks.py) on the running app. [Pictures](2026-12-25-redesign-inbox-search/screens.jpg): the Inbox with its preview, Quick open over it, the phone's Inbox and search.

### B1 to B7: live

- **Check:** `python3 documentation/verification/2026-12-25-redesign-inbox-search/live-checks.py <data folder>`, with the app on `:9377`.
- **Result:** seven `PASS` lines. The console holds two "BackHandler is not supported on web" errors, which this work does not touch.
- **Shown able to fail:** on the starting code (92f876a), six lines print `FAIL`; the Enter check passes there, as Enter opening the first row is kept behaviour.

### B1, B3, B5, B8, B9's rule, B10: by test

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/shell` and `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service/test/work/attentionItems.test.ts`.
- **Shown able to fail:** `python3 documentation/verification/2026-12-25-redesign-inbox-search/mutations.py <scratch worktree>` checks the tests pass unbroken, then breaks thirteen behaviours one at a time and prints `CAUGHT` for each. The 44 minimum and the full screen of B7 are checked live only.

## Review

One fresh-context reviewer read the diff on standards and specification. Fixed before these checks: triple backticks inside a sentence cut a row's words; failed quests were missing from Needs you; the Borderlands channel's button said "Open Outpost"; a long subtitle could crush a row's title; the highlight could slide to another row; the unread count vanished on the selected row and repeated the line of a row with no words; two test files passed their size limits; row decisions sat in components. Left as they are: unread rows show a dot, not the thread's state mark, because a row carries no state; a ritual's row does not say "Ritual"; the desktop's filter returns to All after leaving the page; the search field draws no ring, its caret showing the focus. The reviewer could not be asked to check the fixes; the author did, with the checks above.

## Reproduction

A fresh-context agent reran the live checks, the mutations, the tests, the typecheck, the linter, the desktop build and the whole suite from this file.

- **Matched:** seven `PASS` lines, eleven `CAUGHT`, the 706 files and 5673 tests, the typecheck, the lint counts and the build.
- **Weaknesses it found, then fixed:** nothing tested the line of an older host's row (B10) or the length the host sends (B1); the Enter check would have passed on Escape, as the preview shows the same question; the search checks did not measure the full screen, nor which section the failed quest stood in; the filter check did not return to All. `inboxRowView.test.ts`, an assertion in the service test, a control run and two mutations were added, and the live checks tightened. The author reran them: seven `PASS`, thirteen `CAUGHT`.
- **Not rerun by it:** the run on the starting code, which predates the tightened checks.

## After the pull request's review

CodeRabbit raised five minor points on pull request 87, all valid and fixed: the row's preview line removed marks inside code; a field holding only blanks was not read as empty; the highlight was looked up in the old list with the new list's bounds; a quest changing section got a new row, which dropped the focus it held (the list now has one parent); A7 left rows under 30px out of its height check.

- `quickOpenRetention.test.ts` and one new case in `inboxRowRules.test.ts` fail without the fixes and pass with them.
- In the app, a focused recent quest that fails moves to Needs you and keeps the focus and the highlight.
- A1 to A7 each passed on the fixed code, over two runs: A4 needs a recent quest that waits for nothing, and opening one before the run marks rows read for A1 to A3.
- Checked by the author only; no second reproduction.

## Regressions

- The whole suite (`ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run`): 706 files and 5673 tests pass, 5 files and 64 tests skipped. The two tests of `inboxRowView.test.ts` were added after that run and pass.
- `bun run typecheck` passes; `bun run check` reports six warnings and one note, none in files this work touches; the desktop build passes.

## Not proven

- The look (B11).
- The highlight in an open palette (B9).
- Android and iOS devices, a packaged app, a real harness, a second Realm, a paired computer of an older release.
- The preview's header still does not name the conversation; panel headers are batch 7.

## Reproduce

1. Start the app as [the recording guide](../readme/recording/README.md) describes, with the fake harness, and the data the head of `live-checks.py` names. Start the desktop app with `--remote-debugging-port=9377`.
2. Run the commands above. `live-checks.py` writes to the data folder it is given; `mutations.py` edits the worktree it is given and restores each file, so give each a scratch one.

## New files

`apps/app/test/shell/inboxRowView.test.ts`, `documentation/verification/2026-12-25-redesign-inbox-search.md` and its folder (`live-checks.py`, `mutations.py`, `screens.jpg`).
