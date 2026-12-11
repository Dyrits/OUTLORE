# Proof: one scope for what waits on the owner, and no ring between folders (architecture batch 4)

The Inbox and the Channels take their scope from one module, `connectors/` no longer needs `work/`, and `lore/` and `connectors/` erase their own records.

- **Date:** 2026-12-10
- **Starting commit:** `a1b5ad0a` (batch 3's tip, with its review fixes)
- **End state:** the commit that adds this record, on `worktree/arch-b4` (figures rerun on 2026-12-11, after rebasing onto those fixes)
- **Agreement:** CHG-1007, CHG-1008; candidates 10 and 11 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html)
- **Environment:** macOS (Darwin 25.6.0), the service's tests with the fake harness
- **Overall verdict:** proven by tests. The live app was not run.

## Claims

Each claim is shown able to fail by a mutation of the end state; the count is the number of the 2,681 `packages/service` tests that then fail.

| | Claim | Mutation | Failing | Verdict |
| --- | --- | --- | --- | --- |
| C1 | Neither list shows what an archived Outpost holds | `archived` | 2 | proven |
| C2 | A Channel gathers only the owner's quests | `channel` | 2 | proven |
| C3 | A Channel's own question reaches the Inbox | `inbox` | 3 | proven |
| C4 | A thread held outside a turn is listed in the Inbox | `held` | 2 | proven |
| C5 | A failed turn is read through the status module | `failed` | 8 | proven |
| C6 | Erasing a Realm erases the history of lore already deleted in it | `history` | 2 | proven |
| C7 | So does deleting a Realm that holds nothing live | `empty` | 1 | proven |
| C8 | Erasing a Realm leaves none of its lore | `lore` | 2 | proven |
| C9 | A connector sees Chronicler's quest as Chronicler's | `chronicler` | 1 | proven |
| C10 | A ring between folders is refused | `ring` | 1,369 | proven: `test/layout` alone fails on it too |

## Evidence

[`reproduce.sh`](2026-12-10-waiting-and-folders/reproduce.sh) runs every check; [`mutate.py`](2026-12-10-waiting-and-folders/mutate.py) holds the mutations.

- **Lists unchanged:** `test/work/ownerWaiting.test.ts` was written against the code before the change and passed there, with the same rows as now. The Companion row was added the same way.
- **The one behavior change (C6):** the test for it failed on the code before the change.
- **No ring:** no file in `connectors/` imports from `work/`.
- **Reviews:** two fresh agents reviewed the change against the repository's standards and against the audit's candidates, then rechecked the fixes.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | 5,371 passed (batch 3 record) | 651 files passed, 4 skipped; 5,377 tests passed, 28 skipped |
| Types | `bun run typecheck` | no errors | no errors |
| Lint | `bunx biome check .` | 6 warnings, 1 info | 6 warnings, 1 info |

## Not proven

- Nothing was run in the live app.
- The two lists still differ, as before: only the Inbox lists a missing folder; only a Channel lists a Companion's question or a question left on a quest marked done.
- Some thread state checks outside the audit's list remain (`budgetPeriods.ts`, `askOwner.ts`, `realmActivity.ts`, `messaging.ts`, `errandEnding.ts`).
- Starting an Outpost afresh deletes its lore in the order saved, as before; no test fixes that order.

## Reproduce

From the repository root:

```sh
git worktree add --detach .worktrees/batch-4-proof worktree/arch-b4
cd .worktrees/batch-4-proof
sh .agents/worktree-setup.sh
sh documentation/verification/2026-12-10-waiting-and-folders/reproduce.sh
```

## Reproduction

Run on 2026-12-11 with `reproduce.sh` in a fresh worktree of the end state's code, which gave the figures above, except that `history` showed one failure more than its two tests; rerun alone, as `empty` was, it failed the two the record counts. The script was not rerun by a second agent.

## New files

`mutate.py` and `reproduce.sh` beside this record; the tests are committed with the work.
