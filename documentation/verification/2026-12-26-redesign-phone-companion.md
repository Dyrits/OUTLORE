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
