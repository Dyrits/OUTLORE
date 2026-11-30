# Proof: Retry after a failed wake (CHG-0812)

Branch `fix/retry-failed-wake` on `origin/main` (`bd0798ab`). Run from `packages/service`: `CI=1 bunx vitest run <file>`.

## Claims

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| C1 | Retry on a Failed thread with no message waiting (a Claude Code wake that hit the plan limit) runs a turn on the Companion chosen after the failure, with a fixed "Retry: …" note (CHG-0813: the failure's text no longer goes into the note). | `test/harness/claudeRetryWake.test.ts`: 1 passed. Without the change to `src/work/threadRecovery.ts` the same test fails (the thread stays Failed, so no turn ran; 5 s timeout). | proven |
| C2 | The note is marked as not the owner's own words (`suggested_messages`, SA-06). | The same test reads `suggested_messages` for the note's id and expects one row. Mutation of 2026-11-30: with the `INSERT INTO suggested_messages` line removed from `src/work/messageProvenance.ts` (restored afterwards), the test fails at exactly that assertion, "expected [] to have a length of 1 but got +0". | proven (mutation) |
| C3 | Retry with a message waiting, and the folder Retry, behave as before. | `test/work/handover.test.ts`, `test/work/workspaces.test.ts`, `test/harness/claude.test.ts`, `claudeSteering.test.ts`: 47 tests passed across the four files (48 with `claudeRetryWake.test.ts`). | proven (existing tests, unchanged) |
| C5 | Retry in an ended quest reopens it with the "Reopened by the user" journal entry before writing the note (CHG-0813). | `test/harness/claudeRetryWake.test.ts`, second test: 2 tests pass. Mutation of 2026-11-30: with the `reopenMission` call removed from `src/work/threadRecovery.ts` (restored afterwards), the test fails at the journal assertion, expected `["Archived by the user", "Reopened by the user"]`. | proven (mutation) |
| C4 | The note's look in the conversation, and a real Claude turn at a plan limit. | Not run. | awaiting human judgment |

## Checks

- `bunx biome check packages/service documentation`: no errors (4 warnings, none in changed files).
- Service typecheck (`bunx tsc --noEmit -p .` in `packages/service`) passed on the working tree before the branch was rebuilt on `origin/main`; the pre-commit hook runs the workspace typecheck on the commit.
- Reproduction of 2026-11-30, from a fresh shell on the branch: C1's file passes (1 test, 11.9 s), the C2 mutation fails at the suggested-messages assertion, and the four C3 files pass (47 tests).
- Not checked: a live Claude turn at a plan limit, and how the note looks in the conversation (C4).
- After the review of PR 7 (CHG-0813), 2026-11-30: `bunx biome check packages/service documentation` no errors (4 warnings, none in changed files), service typecheck clean, and the full suite (`CI=1 bunx vitest run`) 446 files passed, 7 skipped; 3,872 tests passed, 82 skipped, 0 failed.
