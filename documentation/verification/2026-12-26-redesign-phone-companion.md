# Verification: the phone's Companion sheet chooses model, effort and permissions (CHG-1077)

Verdict: proven, but for the look, which awaits the owner. Starting commit: `29528f1`.

The [redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 7, and the approved mockup of the phone's sheet: models as rows with the current one checked, then **Effort** and **Permissions** bars.

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The **Companions** chip opens a sheet titled **Companion** with the account's models, the current one checked, the effort and the permissions in force | mockup | proven |
| C2 | Another model or effort applies to the thread at once: the message box reads it | mockup, rules of the pickers | proven |
| C3 | A permission mode of the thread's own applies and **Use the default** takes it back; pressing the inherited mode leaves it inherited and the sheet says it is the default | action-approval, review | proven |
| C4 | A model change keeps the thread's account, and its effort only if the model offers it; a model without levels has no effort bar | rules of the pickers | proven |
| C5 | Backups on another harness or account are rows too, with their effort, once each; a press hands the thread over | design | proven |
| C6 | A removed or signed-out account lists only the current model; a backup that cannot run says why and cannot be chosen | review | proven |
| C7 | A refused change shows at the top; plan limits show only when the account reports them | existing behaviour | proven |
| C8 | The context used, which the old sheet showed, is still in **Details** | existing behaviour | proven |
| C9 | The look of the sheet, and of a dimmed row | mockup | awaiting human judgment |

## Evidence

- **Live**, desktop app with demo data at 400×860: [live-checks.py](2026-12-26-redesign-phone-companion/live-checks.py), 6 checks, all pass on the end state (C1, C2, C3, C8). [Picture, light and dark](2026-12-26-redesign-phone-companion/sheet.jpg). The script restores the quest's model, effort and permissions.
- **Shown able to fail**, live, on the starting commit: the first five fail there, the old sheet having no model rows to choose. The sixth (C8) passes there too: it is a no-regression check.
- **Tests**: `phoneCompanionRules.test.ts` and `phoneCompanionSheet.test.ts`, 14 tests; [20 mutations](2026-12-26-redesign-phone-companion/mutations.py), each broken alone in a scratch worktree, all caught (C3 to C7). No test or live check draws a backup that cannot run, so how a dimmed row looks is not observed.

## Regressions

| Check | Command | Result |
| --- | --- | --- |
| Full suite | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 719 files, 5772 tests pass; 5 files and 64 tests skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | baseline: 6 warnings, 1 info |
| Desktop build | `bun run build` in `apps/desktop` | pass |
| Sheet tests, after the reproduction | `node node_modules/vitest/vitest.mjs run apps/app/test/conversation/phoneCompanion` | 14 tests pass |

## Review

One fresh reviewer, standards and specification. Fixed: pressing the permission mode a thread inherits stopped it following the default; a removed account listed models it could not run; a backup row hid its effort and looked usable when it could not run; a comment said a running thread is refused; four specifications did not name the sheet; decisions made in the component moved to `phoneCompanionRules.ts` with tests; three gaps in the tests. The reviewer was not asked a second time.

## Files

Under `apps/app/src`: `conversation/phoneCompanionSheet.tsx`, `conversation/phoneCompanionRules.ts`, `conversation/phoneQuestBar.tsx`, `ui/effortBar.tsx`; the two test files; the conversation-panes, thread-panel, thread-handover, companion-presets and action-approval specifications and the changelog.

## Reproduction

A second agent, with this record and no sight of the implementation, reran the 13 tests of then, the 17 mutations of then (all caught), the live checks on the end state (6 of 6) and on the starting commit, typecheck and lint, and all of `apps/app/test` (2501 pass, 4 skipped), with the same results. It did not rerun the full suite or the desktop build. It found:

- On the starting commit all 6 checks failed, not 5: the old sheet stayed up and its backdrop hid the chip, so only the first check said anything. The script now closes whatever sheet is up before it opens one; the figures above are from the corrected script, run again by the author.
- A backup handed over at another effort or on the thread's account passed every test. A test now presses a backup on another account at its own effort, and three mutations for it are caught.
- No test sees the dimmed style, the disabled state apart from the choice it blocks, the check mark, or a failed read of the panel.

What was changed after the reproduction was run by the author only.

## After the pull request's review

CodeRabbit's review of pull request 93. Starting commit: `a8f80d5`. Verdict: proven.

| # | Claim | Verdict |
| --- | --- | --- |
| R1 | While the sheet stays open, a choice made while an earlier one is on its way builds on it: an effort chosen after a model keeps that model. Once nothing is on its way and the thread has moved, the sheet shows the thread | proven |
| R2 | A model's refusal still shows when the permissions are changed after it | proven |
| R3 | A refused choice goes back to what the thread runs on | proven |
| R4 | The live checks write nothing to a quest that is not in their starting state and exit nonzero on a failed check or restore; the mutation run does not count a run that cannot start | proven |

- **Tests**: `node node_modules/vitest/vitest.mjs run apps/app/test/conversation/phoneCompanion`, 17 pass. The mutation script, now 25 mutations, catches all in a worktree with its own `bun install`; "the next choice forgets the one on its way" (R1), "what was asked stays after the thread moves on" and "a half-done change replaces what was asked" (R1), "a permission change swallows the runner's refusal" (R2) and "a refused choice stays on show" (R3) are among them.
- **Live**: 7 of 7 pass, exit 0. On the quest "Checkout", which runs another model, the script stops before writing and exits 1. In a worktree without `node_modules`, the mutation script stops at "the tests fail before any mutation" and exits 1 (R4). The restore check itself was not made to fail. R1 to R3 are not observed live: the demo host answers too fast to hold a change.
- **Regressions**: full suite 723 files, 5786 tests pass (5 files, 64 tests skipped), run before the 17th test was added; typecheck passes; lint at its baseline; desktop build passes.
- **Left**: an effort sent from the phone still carries the model, account and harness, so it can undo a change made elsewhere that the phone has not yet heard of, as the message box's own picker can. Ruling that out needs the host to accept an effort alone.
- **Left**, found by the reproduction: closing and reopening the sheet while a change is on its way forgets it, so the next choice builds on the thread's last report; if the thread reports only the first of two confirmed changes, the sheet shows that one until the next report; a refusal of a choice that a later one replaced is not said. The live script's guard and restore do not check the account.

### Reproduction of this section

A second agent, with this record only, reran the tests (16 then), the 23 mutations of then (all caught), the run without `node_modules`, the live checks (7 of 7) and the quest "Checkout", typecheck and lint, with the same results. It found that no test saw the line that drops what was asked once the thread moves on; the test and two mutations for it were added after, and run by the author only, as was the narrower wording of R1.
