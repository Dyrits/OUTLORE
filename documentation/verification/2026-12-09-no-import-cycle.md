# Proof: no runtime import cycle in the service

Code moved between files in `packages/service/src` so that no file loads itself back through others, and a test keeps it so.

- **Date:** 2026-12-09
- **Starting commit:** `327ca7ed` (head of `claude/review-fixes-1796828244`)
- **End state:** the commit that adds this record, on `claude/project-thread-gsthbm`
- **Agreement:** CHG-1000; candidate 1 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html)
- **Overall verdict:** proven by tests. The live app was not run.

## Claims

| | Claim | Verdict |
| --- | --- | --- |
| C1 | No runtime import cycle is left among the files of `packages/service/src` | proven |
| C2 | A new cycle fails the check | proven by mutation |
| C3 | The moves change no behavior | proven by tests: typecheck and the full suite pass, and breaking a moved piece fails them |

Type-only cycles remain and are not claimed. The `work`/`connectors` folder ring is also left, for a later batch.

## Evidence

Run from the repository root. For the starting commit and the mutations, use a throwaway worktree under `.worktrees/` prepared with `sh .agents/worktree-setup.sh`.

### C1

On the end state:

```bash
bunx vitest run packages/service/test/layout --retry=0
```

3 tests pass. On `327ca7ed`, with `packages/service/test/layout/importCycles.test.ts` copied into it, 2 pass and `finds no cycle between files` fails, listing 4 groups of 32, 3, 2 and 2 files.

### C2

On the end state, in a throwaway worktree:

```bash
printf '\nimport { threadsLayer } from "./threads.ts";\nexport const mutated = threadsLayer;\n' >> packages/service/src/work/accountsRoot.ts
bunx vitest run packages/service/test/layout --retry=0
```

`finds no cycle between files` fails and names `work/accountsRoot.ts`. Restore with `git checkout packages/service/src/work/accountsRoot.ts`.

### C3

```bash
bun run typecheck
bun run test
```

All 7 workspaces typecheck; 640 test files pass and 4 are skipped, 5,342 tests pass and 28 are skipped.

Each mutation, in a throwaway worktree of the end state, followed by `bunx vitest run packages/service/test/work --retry=0` (1,133 tests) and `git checkout packages/service/src`:

```bash
python3 documentation/verification/2026-12-09-no-import-cycle/mutate.py guard
```

The Chronicler-permanence guard does nothing: 1 test fails.

```bash
python3 documentation/verification/2026-12-09-no-import-cycle/mutate.py abandon
```

Halting a thread no longer abandons its background work: 1 test fails.

```bash
python3 documentation/verification/2026-12-09-no-import-cycle/mutate.py ritual
```

The fallback chain finds no Ritual for a run errand: 9 tests fail.

`bunx biome check .` exits 0 with 6 warnings and 1 info, the same count recorded for the starting commit in the [review-feedback proof](2026-12-08-review-feedback.md).

## Rebased onto the final base

On 2026-12-10 pull request 36's branch was rewritten onto `main`, with new commits up to `c40b813e`, which is now the starting commit. Its last commit made ending background work re-check quest answers, which closed a new loop back to the lifecycle. Abandonment, which answers nothing, moved to `work/backgroundAbandonment.ts`, which the lifecycle and a runner change import; `work/backgroundEnding.ts` keeps the ending that answers.

Rerun on the rebased end state: `bunx biome check .` (6 warnings, 1 info), `bun run typecheck` (all 7 workspaces) and `bun run test` (644 files passed and 4 skipped, 5,353 tests passed and 28 skipped). The `guard`, `abandon` and `ritual` mutations fail 1, 1 and 9 of 1,136 work tests, and the added cycle fails the check. On `c40b813e` with the cycle test copied in, `finds no cycle between files` fails with 3 groups of 48, 2 and 2 files. The figures above and below this section are from the first base.

## Reproduction

Rerun on 2026-12-10 by a fresh agent from this file alone, in its own worktrees at `327ca7ed` and the end state: C1, C2, the full suite, the three mutations and Biome gave the stated results. C2's failing group held 29 files.

One result differed: in a freshly prepared worktree `bun run typecheck` fails in `app` with `TS2688: Cannot find type definition file for 'node'`, at the starting commit too. The installed packages on this machine lack the `apps/app/node_modules/@types/node` link that `apps/app/package.json` declares. With the link added, in the worktree that holds the work, all 7 workspaces typecheck. A `bun install` should restore it; that was not run here.
