# Proof: a quest opened from a channel's card hangs from the message the asking turn read

- **Verdict:** proven
- **Work:** `5c3544d`..working tree on `iterate/owner-words` (C4 starts from `334f892`)
- **Agreement:** CodeRabbit's review of pull request 65, which found that the [owner's words change](2026-12-22-owner-words.md) left such a quest with no anchor
- **Environment:** Linux, Electron's Node, the real service layer over a scratch SQLite file, the fake harness with a 10 ms reply delay; no live harness and no screen
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A quest the owner opens from a channel's card hangs from the owner message the asking turn read, not from one written since | review | proven |
| C2 | It opens, with no anchor, when the owner's Reply already hung a quest from that message | a message holds one quest | proven |
| C3 | A quest the channel opens by itself still hangs from the message its turn read, now checked without relying on a reply delay | review | proven |
| C4 | A message steered into the turn while the card waits does not become the anchor | self-review of C1 | proven |

## Evidence

Each check is in `packages/service/test/work/ownerWords.test.ts`, through the service interface. Each mutation was made alone, in a worktree of `5c3544d` with the changed files copied into it.

### C1: the card's anchor

- **Check:** "hangs from the owner message the asking turn read, not from one written since": the channel's turn names a quest already there, so it holds a card; a second message is written; the card is answered with a new quest.
- **Shown able to fail:** before and after, `Received: null` with the source of `5c3544d`. Mutation, the thread's latest owner message in place of the turn's: `Received: "Written since"`.
- **Result:** passes on the end state.

### C2: a held message

- **Check:** "opens with no anchor when the owner's Reply already hung a quest from that message".
- **Shown able to fail:** the held-message query's answer ignored in `readChannelAnchorId`: the test fails, the two others pass.
- **Result:** passes on the end state.

### C3: the quest opened with no card

- **Check:** "hangs from the owner message its turn read, not from one that arrived since". The turn now holds at a question while the other quest starts and the second message is written, and the test reads that message as not delivered before it lets the turn go on.
- **Shown able to fail:** the thread's latest owner message in place of the turn's in `work/suggestions.ts`: `Received: "Still waiting"`. The same on `1dc3715`, before the owner's words change.
- **Result:** passes on the end state.

### C4: a steered message

- **Check:** "is not moved by a message steered into the turn while the card waits": the message is sent with `Steer` and read as delivered before the card is answered.
- **Shown able to fail:** before and after, on the source of `334f892`: `Received: "Steered in since"`.
- **Result:** passes on the end state. The anchor is the latest owner message the turn read that was sent no later than the card was asked.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | 321 files, 2665 tests, 57 skipped | pass: 321 files, 2668 tests, 57 skipped |
| Typecheck | `bunx tsc --noEmit` in `packages/service` | pass | pass |
| Lint | `npx biome check` | 6 warnings, 1 info | 6 warnings, 1 info |

No app file changed.

## Not proven

None.

## Reproduce

```sh
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
  packages/service/test/work/ownerWords.test.ts
git worktree add /tmp/before 5c3544d   # copy ownerWords.test.ts into it, and link node_modules
```

Reproduced: the test run and the run on `5c3544d` were repeated in a clean shell after the worktrees were removed.
Reproduced for C4: the test run and the run on `334f892` were repeated the same way.
