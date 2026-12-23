# Proof: a Reply is refused in the closed conversation even where one was made before

- **Verdict:** proven
- **Work:** working tree on 41895dc5, branch `iterate/remove-global-thread` (CHG-1061, after its review)
- **Agreement:** the [specifications](../capabilities/mission-coordination/specifications.md#the-global-conversation-is-closed-chg-1061), and the review finding that such a Reply succeeded
- **Environment:** Linux, the service tests under Electron with the fake harness
- **Date:** 2026-12-23

It completes C1 of the [earlier proof](2026-12-23-closed-conversation.md), which held only for a message with no reply yet.

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A Reply on a message of the closed conversation is refused, also where the message had one before it closed | the review | proven |

## Evidence

### C1

- **Check:** `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service/test/work/closedConversation.test.ts --retry=0`
- **Shown able to fail:** before and after. With the case added and `replies.ts` as at 41895dc5, it fails (1 failed, 5 passed).
- **Result:** 6 passed with the refusal moved above the lookup.
- **Reproduced:** by the same agent, both runs in this order.

## Not proven

None. Not run: a real harness, the running app.
