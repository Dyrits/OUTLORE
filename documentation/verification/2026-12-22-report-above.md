# Proof: what the thread above learns is decided in one module, and behaves as before

- **Verdict:** proven
- **Work:** `970366a`..working tree on `iterate/report-above`
- **Agreement:** candidate 2 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), which the owner chose to implement
- **Environment:** Linux, Electron's Node, the real service layer over a scratch SQLite file, the fake harness; no live harness and no screen
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A failed errand is told to its parent except for the same cases as before | diff | proven |
| C2 | An errand's question goes to its parent except for the same cases as before | diff | proven |
| C3 | A quest's channel gets its answer after a turn or background work, from the same threads, and not while a non-aside, unarchived thread of the quest has background work | diff (two copies made one) | proven |
| C4 | A failure a backup takes over, with a message waiting for it to run, is still not reported | diff (a screen refresh flag replaced by an explicit answer) | proven |

## Evidence

Every check is in `packages/service/test/work/`. Each was shown able to fail by one mutation at a time of the file named, in a separate worktree.

| Claim | Mutation | Test that failed |
| --- | --- | --- |
| C1 | the "already sent its result" case dropped | `failureReports`: says nothing of an errand whose failed turn had already sent its result |
| C1 | parent Failed, parent archived, errand archived, quest closed: each dropped | `reportAbove`: is kept from a parent that can no longer take it |
| C2 | parent Stopped dropped; chatter pause ignored | `errandQuestions`: falls back to asking the owner |
| C2 | parent archived, quest over: each dropped | `reportAbove`: is kept from a parent that can no longer take it |
| C3 | an errand that reported no longer answers | `questAnswers`: posts the quest's answer once when an errand that reported ends its turn |
| C3 | background work ending no longer answers | `questAnswersBackground`: posts the quest's answer when background work ends normally |
| C3 | the background work ignored | `reportAbove`: waits while any thread of the quest still has background work |
| C4 | the fallback always says nobody took over | `failureReports`: says nothing of a failure a backup Companion takes over |

- **Result:** all pass unmutated.
- **Reproduced:** the six files were rerun in the checkout after the worktree was removed; all pass.

Seven of these mutations survived the tests as they were before this change (the conditions were untested already); `reportAbove.test.ts` was written for them, and they were then rerun.

## Correction after review

C3 did not hold in one case. A turn's end had read the thread's background work once, before deciding the answer; the shared function read it again. When the harness process died between the two, an errand that reported in that turn let the channel get the answer. CodeRabbit's review of pull request 66 found it. The first read holds the answer again.

- **Check:** `questAnswersBackground`, "posts no answer when the harness process dies while a reporting errand's turn is ending": the registry empties right after the turn's end first reads it.
- **Shown able to fail:** before and after. Without the fix the channel holds 1 answer. On `970366a` the test passes, as the behavior before this change.
- **Regressions:** after the fix, the service tests pass (322 files, 2671 tests, 57 skipped), typecheck passes, and lint reports the same 6 warnings and 1 info.
- **Reproduced:** the test file was rerun in a clean shell, and in a worktree of `0f677cb`, where that one test fails.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | not run | pass: 321 files, 2665 tests, 57 skipped; one unrelated test (`claudeWorktrees`) passed on retry |
| Typecheck | `bunx tsc --noEmit` in `packages/service` | not run | pass |
| Lint | `npx biome check` | 6 warnings, 1 info | 6 warnings, 1 info |

The full suite ran before `reportAbove.test.ts` was added; that file adds 2 tests.

## Not proven

None.

## Reproduce

```sh
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
  packages/service/test/work/{reportAbove,failureReports,errandQuestions,questAnswers,questAnswersBackground,questAnswersWake}.test.ts
```

## New files

`packages/service/test/work/reportAbove.test.ts`, committed with the work.
