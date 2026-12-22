# Proof: failures and answers reach the thread above

- **Verdict:** not proven overall: what the service does is proven by tests; no live app was run and no real model answered.
- **Work:** `237b288`..the commit that last changes this record, on `iterate/quest-hear-back`
- **Agreement:** CHG-1038 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md)
- **Environment:** Linux cloud container, service tests under Electron as Node, fake and stand-in harnesses
- **Date:** 2026-12-21

## Claims

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C1 | An errand that fails with no backup left tells its parent, with the reason, and the parent takes a turn | `failureReports.test.ts` (removing the call failed it) | proven |
| C2 | A quest that owes its channel an answer and fails tells the channel once, and nothing when its answers are off or a backup takes over | `failureReports.test.ts` | proven |
| C3 | A posted answer wakes the channel, also when the channel is at work as it arrives | `questAnswers.test.ts` (removing the wake failed it) | proven |
| C4 | A turn holding none of the owner's words opens no quest by itself | `failureReports.test.ts` (opening without the rule failed it) | proven |
| C5 | A real model stays quiet, or takes the right next step, when an answer wakes it | none | unproven |
| C6 | One turn per answer is a cost the owner accepts | none | awaiting human judgment |

## Evidence

- Whole suite (`ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run`) with the wake in: 20 failed, 5,509 passed, 64 skipped. The failures came from the channel's own turn (harness process and usage counts) and from tests that opened a quest with no turn.
- After the adaptations, the failing files were run again and passed. Tests that count processes or turns switch quest answers off (`muteQuestAnswers`).
- Then the whole suite once, on the branch as pushed: 677 files passed, 5,529 tests passed, 64 skipped.
- `bunx tsc --noEmit` in `apps/app` and `packages/service` passes; `npx biome check` reports only findings in files this work does not touch.

## Not covered

- A channel held at its budget reads the waiting answers at its next turn, not when the budget is raised.
- Answers that were unread when Outlore stopped wake nothing at start; the next turn reads them.

## For the owner

Run a quest from a channel on a live app and watch what the assistant writes when the answer arrives.

## Follow-up: review findings (2026-12-22)

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C7 | An errand turn that already sent its result and then fails adds no "sends no result" notice to its parent | `failureReports.test.ts`, "already sent its result" (dropping the `reported_turn_id` condition failed it) | proven |
| C8 | `forward_message` forwards nothing written in the owner's place, such as a retry note | `forwarding.test.ts`, "written in the owner's place" (dropping the `suggested_messages` condition failed it) | proven |
| C9 | The blueprint and thread-tree specification name the cases where no failure report goes | read against `failureReports.ts` | proven by reading only |

- Both mutations ran in a separate worktree of the end state.
- Reproduced: the two test files passed (11 tests), then the whole suite in a separate run passed (677 files, 5,531 tests, 64 skipped). `bunx tsc --noEmit` passes in `apps/app` and `packages/service`; `npx biome check` reports only findings in files this work does not touch.
- C8 marks the message as suggested with a database trigger; no test drives a real failed turn and Retry in a channel.
- The failure report carried the harness's own reason text into the thread above. The owner chose to remove it (2026-12-22):

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C10 | A failure report holds none of the failure's own text, for an errand or a quest; this replaces "with the reason" in C1 | `failureReports.test.ts` (run against the previous commit's service code, it failed) | proven |
| C11 | A failed turn that no message started, such as a background wake, is reported even when the thread has a backup: nothing would run it again | `failureReports.test.ts`, "failed background wake" (failed before the fix: the errand stayed Failed and its parent heard nothing) | proven |
