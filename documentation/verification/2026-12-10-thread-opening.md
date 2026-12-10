# Proof: thread opening and wake handling (architecture batch 2)

A recorded message wakes its thread by itself, a new quest is recorded in one pass, and a command that runs other operations carries their follow-ups whole, with no change in behavior.

- **Date:** 2026-12-10
- **Starting commit:** `36cb8e17` (`main`)
- **End state:** the commit that adds this record, on `claude/project-thread-gsthbm`
- **Agreement:** CHG-1003 to CHG-1005; candidates 2 and 4 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html)
- **Environment:** macOS (Darwin 25.6.0), the service's tests with the fake harness and a real temporary SQLite store
- **Overall verdict:** proven by tests. The live app and real harnesses were not run.

## Claims

Each claim is shown able to fail by a mutation of the end state; the count is the number of the 1,145 `packages/service/test/work` tests that then fail.

| | Claim | Mutation | Failing | Verdict |
| --- | --- | --- | --- | --- |
| C1 | A recorded message wakes its thread after the commit | `wake` | 38 | proven |
| C2 | A start that fails halfway wakes nothing it recorded | `savepoint` | 5 | proven |
| C3 | A repeated request wakes what the first one did | `replay` | 1 | proven |
| C4 | A quest opened from a channel takes its backups and permission setting | `channel` | 1 | proven |
| C5 | A quest hangs from the message it was opened from | `anchor` | 6 | proven |
| C6 | Chronicler hears back from the quests it opens | `chronicler` | 4 | proven |
| C7 | A start is judged on the Realm's default Companion when it takes over | `takeover` | 1 | proven |
| C8 | A Realm a quest cannot go in is refused before its text is judged | `order` | 2 | proven |
| C9 | An errand takes the backups it is opened with, over its parent's | `errand` | 3 | proven |
| C10 | A command that runs other operations carries all they leave to do | `combine` | 25 | proven |

## Evidence

[`reproduce.sh`](2026-12-10-thread-opening/reproduce.sh) runs every check; [`mutate.py`](2026-12-10-thread-opening/mutate.py) holds the mutations.

- **No change in behavior:** the full suite passes. The existing tests changed only where an internal signature did, and one scoping test gained a second message, because the anchoring it had skipped now happens where a card is answered.
- **C4 and C8 against the start:** `suggestionBackups.test.ts` and `realmStartAdmission.test.ts`, with their new tests, pass on `36cb8e17` too (9 tests).
- **Reviews:** two fresh agents reviewed the change against the repository's standards and against the audit's two candidates. The behavior review found one change, a Realm refusal that had moved behind the text check; it was fixed and C8 added.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | not run now (5,356 passed at batch 1) | 649 files passed, 4 skipped; 5,364 tests passed, 28 skipped |
| Types | `bun run typecheck` | not run now | no errors |
| Lint | `bunx biome check .` | 6 warnings, 1 info (batch 1 record) | 6 warnings, 1 info |

## Not proven

- Nothing was run in the live app or against a real harness.
- Part of candidate 4 is not met to the letter: quests, errands and a Companion's hidden quest still have separate inserts, and an errand's anchor is still written after its row, inside the one function that records it.

## Reproduce

From the repository root:

```sh
git worktree add --detach .worktrees/batch-2-proof claude/project-thread-gsthbm
cd .worktrees/batch-2-proof
sh .agents/worktree-setup.sh
sh documentation/verification/2026-12-10-thread-opening/reproduce.sh
```

## New files

`mutate.py` and `reproduce.sh` beside this record; the tests are committed with the work.

## Reproduction

Rerun on 2026-12-10 by a fresh agent from this record, in its own worktree of the end state, with `reproduce.sh`: the ten failing counts, the 9 tests on the starting commit, the type check, the lint counts and the full suite all matched.

Integrated afterwards: rebased onto `1927efce` (pull request 39), with conflicts only in the changelog and work status, and the change numbers moved up by one. The counts above are from before that. On the integrated tip: type check clean, 6 lint warnings and 1 info, 5,366 tests passed, 28 skipped.
