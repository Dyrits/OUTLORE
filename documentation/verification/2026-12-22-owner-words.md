# Proof: the owner's words are defined once, and a channel's quest hangs from the message its turn read

- **Verdict:** proven
- **Work:** `1dc3715`..working tree on `iterate/owner-words`
- **Agreement:** candidate 6 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), which the owner chose to implement
- **Environment:** Linux, Electron's Node, the real service layer over a scratch SQLite file, the fake harness with a 300 ms reply delay; no live harness and no screen
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A quest the channel opens hangs from the owner message its turn read, not from one queued since | candidate 6 | proven |
| C2 | A quest the owner starts by hand during that turn no longer makes the channel fall back to a card | observed while proving C1 | proven |
| C3 | Authority, forwarding and mention reach still exclude other delivery, a thread's message, a Ritual's run message and a suggested message | diff | proven |
| C4 | Mention reach still reads the thread's latest turn | diff | proven |
| C5 | A quest confirmed from a proposal card still hangs from the proposal | diff | proven |

## Evidence

### C1: the anchor

- **Check:** `packages/service/test/work/ownerWords.test.ts`, through the service interface: a channel message whose turn calls `suggest_mission`, then, while it runs, a quest started by hand and a second channel message.
- **Shown able to fail:** before and after. In a worktree of `1dc3715`: `Expected: "call suggest_mission …"`, `Received: "Still waiting"`.
- **Result:** passes on the end state.
- **Reproduced:** rerun in the checkout after the mutation worktrees were removed; same result.

### C2: a quest started by hand

- **Check:** the same test without its "Still waiting" message.
- **Shown able to fail:** before and after. On `1dc3715` the suggestion stayed unanswered as a card (`"outcome": null`) and the test did not settle: the latest message was the hand-started quest's copied opening, which already holds a quest.
- **Result:** passes on the end state; the quest opens under the request.
- **Reproduced:** run once on each side, as above.

### C3: the four conditions

- **Check:** the service tests of forwarding, mentions, suggestion authority and the assistant's actions.
- **Shown able to fail:** one mutation each of `work/messageProvenance.ts`.
  - No "delivered to this turn": 2 tests fail (`forwarding`, `ownerWords`).
  - Suggested messages allowed: `forwarding`, "forwards nothing from a turn that holds only words written in the owner's place".
  - Ritual run messages allowed: `mentions`, "does not grant reach … from a Ritual run's trigger".
  - Thread messages allowed: `mentions`, "grants nothing for an @ a thread wrote".
- **Result:** all pass unmutated.

### C4: the latest turn

- **Check:** `mentions.test.ts` with its neighbors.
- **Shown able to fail:** `latestTurnOf` made to read the oldest turn: 5 tests fail.
- **Result:** passes unmutated.

### C5: a proposal's anchor

- **Check:** `replies.test.ts`, "anchors the confirmed quest to the proposal reply and preserves its triggering message".
- **Shown able to fail:** `readProposalAnchorId` made to return nothing: that test fails, and 325 others pass.
- **Result:** passes unmutated. The claim covers a card with a proposal message only. This proof first said that the removed fallback was unreachable; it was not: a channel's card has no proposal message, and its quest lost its anchor until the [fix](2026-12-22-channel-card-anchor.md).

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | not run | pass: 321 files, 2665 tests, 57 skipped |
| Typecheck | `bunx tsc --noEmit` in `packages/service` | not run | pass |
| Lint | `npx biome check` | 6 warnings, 1 info | 6 warnings, 1 info |

The full suite ran before `ownerWords.test.ts` took its final form; that file was rerun alone afterwards. No app file changed.

## Not proven

None.

## Reproduce

```sh
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
  packages/service/test/work/{ownerWords,forwarding,mentions,suggestionAuthority,replies}.test.ts
git worktree add /tmp/before 1dc3715   # copy ownerWords.test.ts into it, and link node_modules
```

## New files

`packages/service/test/work/ownerWords.test.ts`, committed with the work.
