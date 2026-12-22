# Proof: the assistant has no name and behaves as before

- **Verdict:** not proven overall: the wording and the unchanged behaviour are proven by tests and by the diff; no live app was run and no real model answered.
- **Work:** `6238f1d`..the commit that last changes this record, on `iterate/chronicler-name`
- **Agreement:** CHG-1037 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md)
- **Environment:** Linux cloud container; service tests under Electron as Node
- **Date:** 2026-12-21

## Claims

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C1 | The app's wording no longer says Chronicler | `grep -rn Chronicler apps/*/src packages/*/src` leaves comments, identifiers, stored values and one old migration; component tests for the column and the budget panel | proven |
| C2 | The agent's instructions carry no name, in the app's conversation and in a channel's | `instructions.test.ts` (putting "You are Chronicler." back failed it) | proven |
| C3 | No app guide topic says Chronicler | `appGuide.test.ts` | proven |
| C4 | Behaviour is unchanged: who may use which tool, what is dispatched and what comes back | Source diff with string literals blanked differs only by two lines of screen text and one choice between two headings in `instructions.ts`; the whole suite, with only wording expectations changed | proven for the code |
| C5 | A real model follows the nameless instructions as it did the named ones | none | unproven |
| C6 | The screens read well with the new wording | none; not seen on a live app | awaiting human judgment |

## Evidence

- Whole suite before the test updates (`ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run`): 26 failures, all on the old wording. The source did not change after it.
- The 16 failing files and `usageLabels.test.ts` after the updates: 17 files, 179 tests passed. Then one test each added to `instructions.test.ts` and `appGuide.test.ts`: both files, 54 tests passed.
- `bunx tsc --noEmit` in `apps/app` and `packages/service` passes; `npx biome check` reports only findings in files this work does not touch.

## For the owner

1. Open a channel on a running window: the empty conversation, the line under it, the message box, a new quest card, the budget panel and the usage rows.
2. A thread title already stored as "Chronicler" keeps it; say if it still shows anywhere.

## Seen while checking, not changed

A completed quest posts its answer back under the channel message, and an errand reports to its quest. A failed or interrupted quest posts nothing to the channel, a failed errand sends its parent no message, and the channel's agent reads a quest's answer only at its own next turn.

## Follow-up: review findings (2026-12-21)

CodeRabbit's review of the pull request found four things, all fixed.

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| F1 | `read_app_guide` still answers the former topic id `chronicler` | `appGuide.test.ts` (removing the alias failed it) | proven |
| F2 | The guide no longer says the assistant never opens a quest on its own: a channel opens one on the owner's request | `appGuide.test.ts` (the old sentence failed it); the behaviour is `replies.test.ts` | proven |
| F3 | The budget editor names the assistant's budget, not the channel's | `useChannelBudgets.test.ts` (the old title failed it) | proven |
| F4 | A usage record of the assistant's own conversation shows no stored "Chronicler" title | `usageReport.test.ts` (reading the stored title failed it) | proven |
