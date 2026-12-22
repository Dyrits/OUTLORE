# Proof: the update question says how many turns a restart stops

- **Verdict:** not proven overall: the count and the words are tested; no packaged app with a downloaded update was run.
- **Work:** the commit that adds this record, on `iterate/restart-turn-count`
- **Agreement:** CHG-1041 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md); item 5 of the app updates entry in the [backlog](../backlog.md) as of CHG-1040
- **Environment:** Linux cloud container; react-native-web on a stand-in page; the composed service with a fake updater
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The host's update view carries the number of running turns, armed or not | diff | proven |
| C2 | The words say none, one, or several turns, and keep the earlier sentence without a count | backlog item 5 | proven |
| C3 | The update question asks the connected host once and shows its count; a host that fails or tells none leaves the plain words | diff | proven |
| C6 | A host that cannot count the running turns still says where the update stands, without the count | review of pull request 57 | proven |
| C4 | The window's own screens give the question the link to the host | `App.tsx` | unproven |
| C5 | On a packaged desktop app the question reads right before a real restart | backlog item 5 | awaiting human judgment |

## Evidence

Checks: `packages/service/test/update/hostUpdate.test.ts` (C1), `apps/app/test/foundation/updateText.test.ts` (C2) and `apps/app/test/updates/restartWarning.test.ts` (C2, C3). The last one draws the web Modal in place, since it draws nothing outside a browser.

Each was shown able to fail, in a separate worktree:

| Claim | Mutation | Failed |
| --- | --- | --- |
| C1 | the count replaced by 0 | 4 tests of `hostUpdate.test.ts` |
| C2 | the words ignore the count | 3 tests across the two app files |
| C3 | the host never asked | both tests that expect a count |
| C3 | the question keeps fixed words | "carries the count of the turns its restart stops" |

C6 was added after the review: its test in `hostUpdate.test.ts` renames the turns table, and before the change the request failed with `no such table: turns`. Afterwards the `update/` and `remote/` tests (148), the three app tests and the service typecheck passed, again from a cleared environment; the whole suite was not run again.

C4 was read in the diff: `App.tsx` provides `ConnectedClientContext` around the connected window, which holds the top bar, the banner and Settings. The screen that waits for a host does not, and shows the plain words.

The question is offered only by a desktop window showing its own computer (`useAppUpdates`), so the connected host is the one that restarts.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | pass: 680 files, 5,550 tests, 64 skipped |
| typecheck | `bunx tsc --noEmit` in `apps/app` and `packages/service` | pass |
| lint | `npx biome check` | pass: 6 warnings and 1 info, all there before |

**Reproduced:** by the author, the three test files again from a cleared environment (`env -i`); no subagent was used.

## Not proven

- C4: a test would have to start the whole app with a desktop update bridge.
- C5: needs a published release newer than the installed one.

## New files

`apps/app/test/updates/restartWarning.test.ts`, committed with the work.
