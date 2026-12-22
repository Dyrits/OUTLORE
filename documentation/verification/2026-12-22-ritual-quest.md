# Proof: "is a Ritual's" is defined once, and every query asks the same question as before

- **Verdict:** proven
- **Work:** `b460fd1`..working tree on `iterate/ritual-kind`
- **Agreement:** candidate 7 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), which the owner chose to implement
- **Environment:** Linux, Electron's Node, the real service layer over a scratch SQLite file, the fake harness; no live harness and no screen
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The thirteen queries that filtered or marked Ritual quests are the same queries as before | diff | proven |
| C2 | A Ritual's quest, its conversation and its runs are told apart from ordinary quests and errands | candidate 7 | proven |
| C3 | The Ritual's conversation still refuses messages and errands by hand, keeps reports quiet, and records no answer owed | diff (queries replaced by calls) | proven |

## Evidence

### C1: the same queries

- **Check:** `python3 -I documentation/verification/2026-12-22-ritual-quest/same-queries.py.txt` puts each query back as written before and compares each file with the starting commit, imports and spacing aside.
- **Shown able to fail:** mutation: the filter dropped from `work/matching.ts` gives "differs: packages/service/src/work/matching.ts", exit 1.
- **Result:** "13 queries in 11 files, 0 files differ", exit 0.
- **Reproduced:** rerun after the mutation worktree was removed; same output.

### C2 and C3: the classification and the calls

- **Check:** `packages/service/test/quests/ritualKind.test.ts` and `work/suggestionAuthority.test.ts`.
- **Shown able to fail:** one mutation at a time in a separate worktree.

| Mutation | Test that failed |
| --- | --- |
| the shared fragment matches nothing | `ritualKind` (and 20 other tests) |
| a run need not sit directly beneath the Ritual | `ritualKind`: expected 'ritualRun' to be 'errand' |
| a run's report wakes the Ritual's conversation | `ritualKind` |
| a Ritual's quest records an answer owed | `ritualKind` |
| the conversation accepts a message | `suggestionAuthority`: refuses a suggestion the owner continues into it |
| the conversation opens errands by hand | `suggestionAuthority`: refuses to open an errand beneath the Ritual by hand |

- **Result:** all pass unmutated.
- **Reproduced:** both files rerun in the checkout after the worktree was removed.

The nested case (an errand beneath a run) is made by moving a thread's parent in the store: no interface opens one today. The answer-owed case calls `recordQuestRequest` directly, since messaging refuses such a message before it.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | not run | pass: 322 files, 2667 tests, 57 skipped |
| Typecheck | `bunx tsc --noEmit` in `packages/service` | not run | pass |
| Lint | `npx biome check` | 6 warnings, 1 info | 6 warnings, 1 info |

The full suite ran before `ritualKind.test.ts` was added; that file was run alone.

## Not proven

None.

## Reproduce

```sh
python3 -I documentation/verification/2026-12-22-ritual-quest/same-queries.py.txt
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
  packages/service/test/quests/ritualKind.test.ts packages/service/test/work/suggestionAuthority.test.ts
```

## New files

`packages/service/test/quests/ritualKind.test.ts` and `2026-12-22-ritual-quest/same-queries.py.txt`, committed with the work.
