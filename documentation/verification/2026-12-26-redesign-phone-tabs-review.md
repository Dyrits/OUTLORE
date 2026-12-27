# Verification: the second review of the phone's four tabs (CHG-1070)

Verdict: proven by tests; nothing was seen running. Starting commit: `92f876a`.

Pull request 86 is too large for CodeRabbit (over 100 files). The owner asked on 2026-12-26 for a second agent to review it instead. It found no phone or Android ability that lost its only route, and seven defects.

## Findings and what was done

| # | Finding | Fix | Verdict |
| --- | --- | --- | --- |
| 1 | On a narrow macOS window, Details' close button sat under the window's own buttons | the header takes the top bar's inset and drag region | proven (markup); not seen on a Mac |
| 2 | The app guide still sent a phone's owner to the removed menu button | the navigation topic describes the sidebar as it is and the phone's tabs | proven by reading |
| 3 | A quest opened from an Inbox row's quest lost its remembered errand | it carries the origin `inbox`: same Back, not named by the row | proven |
| 4 | Back from a quest opened in the Archive's History landed on Archived with the search cleared | the tab and search are kept while the app runs | proven |
| 5 | Stale words: the phone-control specification; the README's phone picture | the specification says **More**, then **Workshop**; the picture is left for batch 10, which retakes the screenshots | open for the picture |
| 6 | A running Outpost was not said aloud | the row's label says **underway** | proven |
| 7 | No test drew the phone's frame, the Archive or Details' header | one test each | proven |

## Evidence

[7 mutations](2026-12-26-redesign-phone-tabs-review/mutations.py), one per behaviour fixed, each undone alone in a scratch worktree, all caught by the tests.

## Regressions

| Check | Command | Result |
| --- | --- | --- |
| Full suite | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 706 files, 5665 tests pass; 5 files and 64 tests skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `bun run build` in `apps/desktop` | pass |

The fixes were not reviewed or reproduced a second time.
