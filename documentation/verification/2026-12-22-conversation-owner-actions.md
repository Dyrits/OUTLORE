# Proof: conversation actions are sent once

- **Verdict:** proven
- **Work:** working tree on d2ce4ce (`iterate/lore-owner-actions`)
- **Agreement:** candidate 9 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), the conversation screens
- **Environment:** Linux, Node 22, the repository's `node_modules`; a web export driven by Chromium (Playwright) against a throwaway service on the fake harness, on empty data for each run
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A suggestion is answered once when an answer is pressed twice | review, diff | proven |
| C2 | A failed turn is retried once from the channel | review, diff | proven |
| C3 | An archived errand is restored once | review, diff | proven |
| C4 | Deletion, a chatter decision, a quest's answers switch, a queued message's actions, Clear all and a listed errand's buttons are still sent once | existing behavior | proven |
| C5 | What follows success or refusal still happens: the answers menu closes, a refused deletion asks again, a refused edit stays open, Clear all tries every message and shows the first refusal | existing behavior | proven |
| C6 | A deletion is still announced when its button has gone by the time the service answers | existing behavior | proven |

## Evidence

### C1 to C3 in the running app

- **Check:** [`conversation.js`](2026-12-22-conversation-owner-actions/conversation.js.txt) sets up a failed quest, a waiting suggestion and an archived errand, then clicks Retry, "Keep here as an aside" and "Restore errand" twice in one task each, and counts the frames the page sends.
- **Shown able to fail:** before and after. The starting commit's export sends each request twice.
- **Result:**

| Press twice | Starting commit | End state |
| --- | --- | --- |
| Retry in the channel | 2 `RetryThread` | 1 |
| Keep here as an aside | 2 `AnswerSuggestion` | 1 |
| Restore errand | 2 `RestoreThread` | 1 |

No page errors on either build.

- **Reproduced:** by the same agent, on fresh data: same readings on the end state.

### C1 to C6 at the screens' interface

- **Check:** `node node_modules/vitest/vitest.mjs run apps/app/test/conversation/conversationActions.test.ts`
- **Shown able to fail:** on the starting commit (with `RestoreErrand` and `ListedErrand` exported for the test), the three tests of C1 to C3 fail; the other six then written guard behavior that already held. Each protection was then broken on purpose in a separate worktree of the end state, and every mutant was caught:

| Mutant | Result |
| --- | --- |
| Suggestion, retry, or restore accepts a second run while one is on its way | caught |
| Chatter, answers switch, deletion, queued row, Clear all, or listed errand loses both guards (the disabled button and the action) | caught |
| The answers menu stays open; a refused deletion keeps the question; a refused edit closes | caught |
| A deletion is announced only while its button stands | caught |
| Clear all shows the last refusal | caught |

- **Result:** 10 passed on the end state.
- **Reproduced:** by the same agent, in the full app run.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | not run | 299 files, 2324 passed, 4 skipped |
| Desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | not run | 25 files, 182 passed, 3 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app`, `bunx tsc -p apps/desktop` | not run | pass |
| Lint | `npx biome check` | not run | 6 warnings and 1 info, in files this work does not change |

The service and shared packages are unchanged.

## Not proven

None of the claims. The actions of C4 to C6 were not driven in the running app. Not run: the Electron window, a phone device, and a live model.

## Reproduce

Build the throwaway service as in [the channel-read proof](2026-12-22-channel-read.md#reproduce), then:

```sh
cp documentation/verification/2026-12-22-conversation-owner-actions/conversation.js.txt /tmp/drive/conversation.js
(cd apps/app && CI=1 bunx expo export --platform web --clear --output-dir /tmp/web)
# Start the service on empty data before each run.
node /tmp/drive/conversation.js /tmp/web after
node node_modules/vitest/vitest.mjs run apps/app/test/conversation/conversationActions.test.ts
```

## New files

`apps/app/test/conversation/conversationActions.test.ts`, `apps/app/test/fixtures/heldHost.ts`, `apps/app/test/fixtures/mountedScreen.ts`, and the script beside this proof.
