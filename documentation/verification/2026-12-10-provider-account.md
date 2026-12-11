# Proof: one module for a provider account (architecture batch 3)

What an account is called and what a turn on it launches with is resolved in one module, and the running service holds the key environments in place of a map the harness module kept for the whole process.

- **Date:** 2026-12-10
- **Starting commit:** `babb897f` (batch 2's tip)
- **End state:** the commit that last changes this record, with the pull request 41 review fixes (C9, C10; figures rerun on 2026-12-11)
- **Agreement:** CHG-1006; candidate 3 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html)
- **Environment:** macOS (Darwin 25.6.0), the service's tests with the fake harness, a stand-in Claude Code and a fake Vault holder
- **Overall verdict:** proven by tests. The live app, real harnesses and a real key store were not run.

## Claims

Each claim is shown able to fail by a mutation of the end state; the count is the number of the 2,675 `packages/service` tests that then fail.

| | Claim | Mutation | Failing | Verdict |
| --- | --- | --- | --- | --- |
| C1 | A turn on a key account launches with its key | `key` | 8 | proven |
| C2 | A replaced key restarts the process | `restart` | 2 | proven |
| C3 | A turn whose key cannot be read launches nothing | `unreadable` | 2 | proven |
| C4 | A removed account is called "Removed account", on a Companion's reply too | `removed` | 3 | proven |
| C5 | A key account's plan limits are never probed | `probe` | 1 | proven |
| C6 | Removing an account drops its held key | `drop` | 1 | proven |
| C7 | A harness's own sign-in goes by the name the owner gave it | `own` | 1 | proven |
| C8 | Startup recovery, moved to its own file, still runs | `recovery` | 3 | proven |
| C9 | A key replaced while a turn waits for its tools is not used again | `captured` | 1 | proven |
| C10 | A thread below a linked folder keeps its process between turns | `unresolved` | 14 | proven |

## Evidence

[`reproduce.sh`](2026-12-10-provider-account/reproduce.sh) runs every check; [`mutate.py`](2026-12-10-provider-account/mutate.py) holds the mutations.

- **No process-wide key state:** `harness/accountKeys.ts` declares no map.
- **No change in behavior beyond C4's name:** the full suite passes. The key account tests now read the held key from the running service, not from the module map.
- **Reviews:** two fresh agents reviewed the change against the repository's standards and against the audit's candidate, then rechecked the fixes. The behavior review found no launch that lost a key or used another account's.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | 5,366 passed (batch 2 record) | 650 files passed, 4 skipped; 5,371 tests passed, 28 skipped |
| Types | `bun run typecheck` | no errors (batch 2 record) | no errors |
| Lint | `bunx biome check .` | 6 warnings, 1 info (batch 2 record) | 6 warnings, 1 info |

## Not proven

- Nothing was run in the live app or against a real harness or key store.
- Two places still name a removed account their own way, as before: usage rows and the Companion's context line. Key state is still read in three places (`accounts.ts`, `companionRefusals.ts`, `planLimits.ts`).
- The Claude Code adapter itself no longer refuses to probe a key account's folder; the only caller skips key accounts.

## Reproduce

From the repository root:

```sh
git worktree add --detach .worktrees/batch-3-proof HEAD
cd .worktrees/batch-3-proof
sh .agents/worktree-setup.sh
sh documentation/verification/2026-12-10-provider-account/reproduce.sh
```

## Reproduction

Run on 2026-12-11 with `reproduce.sh` in a fresh worktree of the end state, which gave the figures above. The script was not rerun by a second agent.

## New files

`mutate.py` and `reproduce.sh` beside this record; the tests are committed with the work. The review fixes add `packages/service/test/harness/claudeProcessReuse.test.ts`.
