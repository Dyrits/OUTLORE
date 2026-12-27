# Proof: fixes from the review of the quest details page (pull request 91)

- **Verdict:** proven
- **Work:** working tree on 4cb5aca (branch iterate/redesign-quest-details)
- **Agreement:** CodeRabbit's review of pull request 91: two findings (a failed journal refresh is silent; the rename dialog can be dismissed while saving) and one architecture note (a draft survives a rename made elsewhere, which the page before discarded)
- **Environment:** Linux cloud container, Bun, Vitest through the repository's Electron
- **Date:** 2026-12-26

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | When the journal cannot be read again, the briefing card keeps the last briefing and says why under it, as an alert | review | proven |
| C2 | Rename quest cannot be dismissed while the name is on its way, and can once it is refused | review | proven |
| C3 | A title changed elsewhere while the dialog is open replaces what was being typed | review, behaviour before 91 | proven |
| C4 | Rename still sends once, closes on success, shows a refusal, saves on Enter, and Cancel sends nothing | CHG-1075 | proven |

## Evidence

### C1

- **Check:** `apps/app/test/quests/briefingCard.test.ts`, `questPanelRules.test.ts`
- **Shown able to fail:** mutations "refresh error dropped" and "refresh error not drawn"
- **Result:** pass; both mutations caught

### C2, C3

- **Check:** `apps/app/test/quests/renameQuestForm.test.ts` (the dialog is drawn in place of the web Modal, as `restartWarning.test.ts` does)
- **Shown able to fail:** mutations "dismissible while saving", "draft kept across rename" and "Cancel live while saving"
- **Result:** pass; the three mutations caught

### C4

- **Check:** the first three tests of `renameQuestForm.test.ts`, now against the dialog
- **Shown able to fail:** mutation "Cancel saves" (the Cancel check used to press the backdrop, which carries the same label; it now presses the button)
- **Result:** pass; caught

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | not run | pass: 721 files, 5760 tests (5 files, 64 tests skipped) |
| Typecheck | `bun run typecheck` | not run | pass |
| Lint | `bun run check` | 6 warnings, 1 info | 6 warnings, 1 info |
| Build | `cd apps/desktop && bun run build` | not run | pass |

## Not proven

None. The running app was not driven: a failed journal refresh and a rename from a second session are not reachable on demand in the demo, so both are checked at the component. Not covered, because this change leaves it alone: the panel handing the journal's error and the live title down, and `OutpostDialog` refusing Escape while busy.

## Reproduce

```sh
node node_modules/vitest/vitest.mjs run apps/app/test/quests/briefingCard apps/app/test/quests/renameQuestForm apps/app/test/quests/questPanelRules
python3 documentation/verification/2026-12-26-redesign-quest-details-review/mutations.py
bun run typecheck && bun run check
```

## Reproduction

A fresh subagent reran the commands: 13 tests passed, 4 of 4 mutations caught, typecheck and lint matched, the tree unchanged. It found that no check pressed the Cancel button itself; that check was then fixed and two mutations added.

## New files

`apps/app/test/quests/briefingCard.test.ts`, `documentation/verification/2026-12-26-redesign-quest-details-review/mutations.py`.
