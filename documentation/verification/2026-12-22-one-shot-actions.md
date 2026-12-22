# Proof: the remaining one-shot actions are sent once

- **Verdict:** proven
- **Work:** working tree on 357cdd9 (`iterate/settings-owner-actions`)
- **Agreement:** candidate 9 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), the actions outside lore, the conversation and settings that nothing guarded
- **Environment:** Linux, Node 22, the repository's `node_modules`; a web export driven by Chromium (Playwright) against a throwaway service on the fake harness, on empty data for each run
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | Answering an approval or a choice question, Retry, Resume, renaming a quest and deleting a Ritual are each sent once when pressed twice | review, diff | proven |
| C2 | Retrying a thread whose folder was gone is sent once | review, diff | proven |
| C3 | A refusal still shows where it showed before, and Skip still answers a choice question with no choice | existing behavior | proven |

## Evidence

### C1 in the running app

- **Check:** [`oneshot.js`](2026-12-22-one-shot-actions/oneshot.js.txt) clicks each button twice in one task and counts the frames the page sends.
- **Shown able to fail:** before and after.
- **Result:**

| Press twice | Starting commit | End state |
| --- | --- | --- |
| Allow | 2 `AnswerQuestion` | 1 |
| Send (choice question) | 2 `AnswerChoices` | 1 |
| Retry | 2 `RetryThread`, "This thread has no failed turn…" shown | 1, no refusal |
| Resume | 2 `ResumeThread`, "This thread is not stopped." shown | 1, no refusal |
| Save (quest title) | 2 `RenameMission` | 1 |
| Delete forever (Ritual) | 2 `DeleteRitual` | 1 |

No page errors on either build. [Before](2026-12-22-one-shot-actions/resume-before.png) and [after](2026-12-22-one-shot-actions/resume-after.png) Resume.

- **Reproduced:** by the same agent from a clean shell, on fresh data: the same counts.

### C1 to C3 at the screens' interface

- **Check:** `node node_modules/vitest/vitest.mjs run` on `apps/app/test/ui/questionActions.test.ts`, `ui/choiceCard.test.ts`, `rituals/ritualActions.test.ts`, `outposts/missingFolderNotice.test.ts`, `quests/missionTitle.test.ts` and `conversation/conversationRecovery.test.ts`.
- **Shown able to fail:** the six send-once tests all fail on the starting commit. On the end state, each change was broken on purpose in a separate worktree; every mutant was caught:

| Mutant | Result |
| --- | --- |
| Approval, choices, Ritual deletion, folder retry, rename or Resume and Retry accept a second run while one is on its way (6 mutants) | caught |
| Send or Skip sends nothing | caught |
| A refused deletion is not reported, the folder retry hides its refusal, a refused retry misses the conversation's error line | caught |

- **Result:** all pass on the end state.
- **Reproduced:** by the same agent from a clean shell, the folders' 69 files passed.

## Changed test

`apps/app/test/ui/choiceCard.test.ts` no longer asserts that `choiceActions` reports a failure: the card's owner action does that now, and `questionActions.test.ts` checks the refusal on screen.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | not run | 306 files, 2346 passed, 4 skipped |
| Desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | not run | 25 files, 182 passed, 3 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app`, `bunx tsc -p apps/desktop` | not run | pass |
| Lint | `npx biome check` | not run | 6 warnings and 1 info, in files this work does not change |

The service and shared packages are unchanged.

## Not proven

None of the claims. C2 was checked by test only. Resume was driven on an errand's pane, not on a channel's conversation, which shares the same guarded call. Resume and Retry share one guard per conversation pane, so while one is on its way a press of the other does nothing. Not run: the Electron window, a phone device, a live model.

## Reproduce

Build the throwaway service as in [the channel-read proof](2026-12-22-channel-read.md#reproduce), then:

```sh
cp documentation/verification/2026-12-22-one-shot-actions/oneshot.js.txt /tmp/drive/oneshot.js
(cd apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web)
# Start the service on empty data before each run.
node /tmp/drive/oneshot.js /tmp/web after
node node_modules/vitest/vitest.mjs run apps/app/test/ui apps/app/test/rituals apps/app/test/outposts apps/app/test/quests apps/app/test/conversation
```

## New files

The five new test files above, and the script and screenshots beside this proof.
