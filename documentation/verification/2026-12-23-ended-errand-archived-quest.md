# Proof: ending an errand of an archived quest posts nothing

- **Verdict:** proven
- **Work:** staged tree on `iterate/channel-hears-ended-errand` at ec4d6944 (CHG-1059, after its review)
- **Agreement:** the [specifications](../capabilities/realm-workspaces/specifications.md) on what a quest sends its Outpost, and the review finding that an archived destination must not consume the reply that is owed
- **Environment:** Linux, the repository's `node_modules`, the service tests under Electron with the fake harness
- **Date:** 2026-12-23

It completes the [earlier proof](2026-12-23-ended-errand.md), whose claims hold for an open quest.

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | Deleting an errand of a quest the owner archived posts nothing to the channel and leaves the owner's request open | the review | proven |
| C2 | Deleting an errand of a quest in an archived Realm succeeds and leaves the request open | the review | proven |
| C3 | An open quest still gets its answer however its errand ends | CHG-1059 | proven |
| C4 | The rest of the service behaves as before | existing behavior | proven |

## Evidence

### C1 and C2

- **Check:** the last two cases of `packages/service/test/work/questAnswersEndedErrand.test.ts`, which ask the running service.
- **Shown able to fail:** in a separate worktree at ec4d6944, without the check that the quest is open, both fail: the archived quest's reply reaches the channel, and the request of the quest in the archived Realm is closed.

### C3 and C4

| Check | Command | Result |
| --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | 324 files passed, 5 skipped; 2681 tests passed, 57 skipped |
| Quest answer tests, after a type error in the new test was fixed | the same, on `packages/service/test/work/questAnswers` | 25 passed |
| Typecheck | `bunx tsc --noEmit` in `packages/service` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

## Not proven

None of the claims. Not run: a real harness and the running app. An archived Outpost has no case of its own: archiving it archives its quests, which C1 covers.

## Reproduce

```sh
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
  packages/service/test/work/questAnswersEndedErrand.test.ts
```

Rerun by the same agent from a clean shell: 8 passed, and 2 failed without the fix.
