# Proof: Thread status module and Chronicle unread predicate (CHG-0830, CHG-0831)

Branch `mission/architecture-audit-24a1c8db` on `origin/main` (`a2c3745f`).

## Claims

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| C1 | Every thread status TypeScript predicate agrees with its SQL fragment across all 56 `(state, blocker, failure)` combinations in SQLite. | `packages/service/test/work/threadStatus.test.ts`: 4 passed, testing `mayTakeTurn`/`mayTakeTurnOf`, `maySweep`/`maySweepOf`, `isAtWork`/`isAtWorkOf`, `isRunning`/`isRunningOf`, `isWaitingInTurn`/`isWaitingInTurnOf`, `isHeldFor`/`isHeldForOf`, `canResume`/`canResumeOf`, `canRetry`/`canRetryOf`, and `threadActionsOf`. | proven |
| C2 | A `Failed` thread later held by a reached budget keeps its `failure`, reports `actions.canRetry === false`, and `RetryThread` refuses it, so the app no longer shows a Retry button that fails. | `packages/service/test/work/failedTurns.test.ts`: 3 passed. Before the change, the new reproduction test failed at `expect(failed.thread.actions.canRetry).toBe(true)` (received `undefined`). | proven |
| C3 | Replacing the re-spelled state lists across `ritualStore.ts`, `turnAdmission.ts`, `pendingMessages.ts`, `threadRecovery.ts`, `attention.ts`, `treeLimits.ts`, `budgets.ts`, `budgetChanges.ts`, `questMoves.ts`, `ending.ts`, and `errandEnding.ts` preserves existing behavior. | 12 related service test files (`threadStatus`, `failedTurns`, `chronicle`, `threads`, `turnAdmission`, `budget`, `questMoves`, `rituals`, `ritualRuns`, `archivingErrands`, `workspaces`, `claudeRetryWake`): 101 passed, 0 failed. | proven |
| C4 | `ConversationFailure` reads `thread.actions.canRetry` (with an older-host fallback) without breaking existing conversation components or tests. | `apps/app/test/conversation/`: 25 files, 159 passed, 0 failed. | proven |
| C5 | `isUnreadAtOf` in `chronicle.ts` evaluates unread timestamps consistently for both column expressions (including `NULL` `read_at`) and numeric `previousReadAt`. | `packages/service/test/work/chronicle.test.ts`: 6 passed, including direct SQLite checks of `isUnreadAtOf`. | proven |
| C6 | Visual check of the Retry button in a live desktop or phone window. | Not run. | awaiting human judgment |

## Checks

- `bunx biome check` on all 21 modified/added code and test files: 0 errors, 0 warnings.
- `bun run typecheck` across all 7 workspaces (`@outlore/contracts`, `@outlore/channel`, `@outlore/controller`, `@outlore/relay`, `@outlore/service`, `app`, `desktop`): exited 0.
- `packages/service`: 12 related test files, 101 tests passed (11 files / 93 tests in the batch run + `questMoves.test.ts` 8/8 standalone after a 5s timeout under parallel load).
- `apps/app`: `test/conversation/` 25 files, 159 tests passed.
