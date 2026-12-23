# Proof: what the tool and the specification say about opening a quest at once

- **Verdict:** proven
- **Work:** working tree on 8ceebd18, branch `iterate/prune-global-remains` (CHG-1062, after its review)
- **Agreement:** the review finding that the description of `suggest_mission` left out when the owner is asked instead
- **Environment:** Linux, the service tests under Electron with the fake harness
- **Date:** 2026-12-23

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A channel turn that holds no message of the owner asks the owner instead of opening a quest, as the description and the specification now say | the review; existing behavior | proven |

## Evidence

### C1

- **Check:** `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service/test/work/replies.test.ts --retry=0`, whose new case wakes the channel with a quest's message.
- **Shown able to fail:** mutation in a separate worktree: `suggestions.ts` treats a turn with no message of the owner as one with it. The quest opens at once and the case fails (1 failed, 24 passed).
- **Result:** 25 passed on the end state.
- **Reproduced:** by the same agent, both runs in this order.

## Not proven

None. Not run: a real harness, the running app.
