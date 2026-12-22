# Proof: the model lists are read ahead, and a kept list is answered at once

- **Verdict:** not proven overall: the behaviour is shown with stand-in tools; no start with the owner's own harnesses was timed.
- **Work:** the commit that adds this record, on `iterate/models-read-ahead`, against `2b87df2`
- **Agreement:** CHG-1040 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md); the owner's note of 2026-11-13 in the [backlog](../backlog.md) ("read them ahead, so no open waits")
- **Environment:** Linux container, Electron's Node, the composed service (`serviceLayer`) with stand-in harness commands
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | At start, each installed harness's list is read once, with no request | backlog | proven |
| C2 | Added accounts are read too; a signed-out one, a key account and a missing harness are not | diff | proven |
| C3 | After the start's read, the first `ListHarnesses` does not run the tool again | backlog | proven |
| C4 | A list older than 10 minutes is answered at once and read again behind the ask | CHG-1040 | proven |
| C5 | Asks that arrive while a list is being read start the tool once | diff | proven |
| C6 | A read that finds no model drops the kept list | diff | proven |
| C7 | An update of a harness makes the next ask read its list again | diff | proven |
| C9 | A list of one model is kept; only the default alone is not (added after review) | diff | proven |
| C10 | A read begun before an update is neither joined nor kept after it (added after review) | CHG-1040 | proven |
| C8 | With the owner's real harnesses, opening a picker no longer waits on a model list | backlog | unproven |

## Evidence

Checks: `packages/service/test/work/modelReadAhead.test.ts` (C1 to C3) and the block "keeping a harness's model list" in `packages/service/test/harness/harnessTools.test.ts` (C4 to C7). 19 tests pass in the two files.

Each was shown able to fail by breaking the code, in a separate worktree unless noted:

| Claim | Mutation | Failed |
| --- | --- | --- |
| C1 | the read-ahead layer removed from `service.ts` | both read-ahead tests |
| C1, C2 | the check of `installation.problem` removed | "reads each installed harness's list once" |
| C2 | the signed-out check removed; added accounts skipped; key accounts not skipped | "reads the owner's added accounts too", once per mutation |
| C3 | the layer removed | "leaves the first screen nothing to run for a list" |
| C4 | an expired list waits for the new read | the expired-list and dropped-list tests |
| C5 | a second read starts while one runs | "starts the tool once" |
| C6 | the old list is kept | "drops a kept list" |
| C7 | an update forgets nothing | "forgets a harness's list" |
| C9 | before the fix, a list of one was dropped | "keeps a list of one model" |
| C10 | before the fix, the update left the running read in place | "does not let a read begun before an update" |

C3, timed once with a stand-in whose list takes 2 seconds: the first `ListHarnesses` took 251 ms with the read at start and about 2.1 s without it.

**Reproduced:** by the author, from a shell with a cleared environment (`env -i`); no subagent was used.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | pass: 679 files, 5,543 tests, 64 skipped (before the last two tests were added to the new file) |
| typecheck | `bunx tsc --noEmit` in `packages/service` | pass |
| lint | `npx biome check` | pass: 6 warnings and 1 info, all there before |

## Not proven

- C8: needs the owner's computer with its harnesses installed. `ListHarnesses` also asks for each version, sign-in state and newest release, which this batch does not read ahead.
- Not checked: how long the start's reads take with all real harnesses, and what they cost in processes. OpenCode's effort levels are warmed after its list, so a start now launches those sessions too.

## Reproduce

```sh
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
  packages/service/test/work/modelReadAhead.test.ts packages/service/test/harness/harnessTools.test.ts
(cd packages/service && bunx tsc --noEmit) && npx biome check
```

## New files

`packages/service/test/work/modelReadAhead.test.ts`, committed with the work.
