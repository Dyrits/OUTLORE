# Proof: the conversation no screen shows is closed

- **Verdict:** proven
- **Work:** working tree on 6f2a8c6a, branch `iterate/remove-global-thread` (CHG-1061)
- **Agreement:** the owner's choice of 2026-12-23 ("remove it, keep the messages"), written in the [specifications](../capabilities/mission-coordination/specifications.md#the-global-conversation-is-closed-chg-1061)
- **Environment:** Linux, the service tests under Electron with the fake harness
- **Date:** 2026-12-23

The closed conversation is the assistant's one outside every channel (`chronicler_channel` empty).

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | Its messages stay, and the owner can neither send into it nor Reply to one of them | the owner's choice | proven |
| C2 | No turn runs in it, even for a message still waiting | the owner's choice | proven |
| C3 | A thread can neither message it nor is told of it, while a channel stays writable | the card: other threads can no longer write to it | proven |
| C4 | A change of the budget for every quest writes no line in it | the diff | proven |
| C5 | A request for a conversation must name a channel | the diff | proven |
| C6 | Channels, quests and errands behave as before | existing behavior | proven |

## Evidence

### C1 to C5

- **Check:** `packages/service/test/work/closedConversation.test.ts`, which asks the running service.
- **Shown able to fail, before:** the same five cases on 6f2a8c6a (with the test's fixture, and `channelId: null` in it, which 6f2a8c6a reads as the Borderlands channel) all fail. The second one fails first on the reach assertion; with the two `mayMessage` lines removed it fails because the agent is told the conversation's thread id.
- **Shown able to fail, mutation:** in a separate worktree of the end state with its own `bun install`, one change at a time:

| Mutation | Case that fails |
| --- | --- |
| `messaging.ts`: the closed check never matches | C1 |
| `replies.ts`: the refusal of a Reply is dropped | C1 |
| the fixture that closes the conversation also deletes the agent's messages | C1 |
| `turnAdmission.ts`: the closed conversation is admitted | C2 |
| `reach.ts`: any assistant may be written to | C3 |
| `controlRequests.ts`: `channelId` may be left out | C5 |

- **Result:** 5 passed on the end state.
- **Reproduced:** by the same agent, in a fresh worktree with its own install: each mutation failed the case above, and the five cases failed on 6f2a8c6a. C4 was added after the mutations and is shown by before and after alone.

A worktree that links the main checkout's `node_modules` is not enough here: `@outlore/contracts` then resolves to the main checkout, and Vite's cache keeps that path for an unchanged test file. The C5 mutation passed that way before the worktree had its own install.

### C6

The full suites below. They failed during the work and were fixed: a forwarded message's choice card lost the message it forwards (`suggestionForward.ts`), and an extra query in turn admission broke three timed cases of `missions.test.ts`.

The tests of what only the closed conversation could do are removed with it: hearing back from its quests, its proposals with a tier and an Outpost, its Replies with no Outpost, and its budget lines.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service --retry=0` | not run | 324 files passed, 5 skipped; 2662 tests passed, 57 skipped (the C4 case came after and passes with its file) |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | not run | 2377 passed, 4 skipped |
| Desktop tests | the same, on `apps/desktop` | not run | 182 passed, 3 skipped |
| Channel, controller, relay, contracts | the same, on those packages | not run | 368 passed |
| Typecheck | `bunx tsc --noEmit` in `packages/service`, `packages/contracts`, `apps/app`, `apps/desktop` | not run | pass |
| Lint | `npx biome check` | 6 warnings, 1 info | 6 warnings, 1 info |

After these runs, the review removed a parameter of the suggestion wait that was always empty, and moved a comment. The forwarding, suggestion, assistant, closed conversation, turn and missions tests then ran again: 135 passed, twice. One run before those two had a single failure, in `forwarding.test.ts` ("forwards verbatim text and attached files to one quest"); that file passed alone (5 of 5) and in both reruns, and the cause was not looked for.

## Not proven

None of the claims. Not run: a real harness, the running app, and an install that holds the conversation from an earlier version (the test closes a new one by hand).

## Reproduce

```sh
bun install
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
  packages/service/test/work/closedConversation.test.ts --retry=0
```

## New files

`packages/service/test/work/closedConversation.test.ts`, committed with the work.
