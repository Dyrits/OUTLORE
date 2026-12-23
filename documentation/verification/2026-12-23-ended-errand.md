# Proof: the channel hears a quest whose errand ends with no result

- **Verdict:** proven
- **Work:** staged tree on `main` at 464c9779 (CHG-1059)
- **Agreement:** the suspected bug of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), "if a sub-thread never reports, the channel may never get an answer"
- **Environment:** Linux, the repository's `node_modules`, the service tests under Electron with the fake harness
- **Date:** 2026-12-23

The owner was asked what the channel gets in this case. This proves the recommended choice, the quest's last reply; the choice itself is theirs.

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | After a quest replied, stopping, marking done, archiving or deleting the errand it waited for sends the reply to the channel | the report | proven |
| C2 | So does the errand's turn ending without a report | the report | proven |
| C3 | Nothing is sent while another errand works, or when the owner stops the quest's own thread | existing behavior | proven |
| C4 | The rest of the service behaves as before | existing behavior | proven |

## Evidence

### C1 and C2

- **Check:** the first five cases of `packages/service/test/work/questAnswersEndedErrand.test.ts`, which ask the running service and read the channel.
- **Shown able to fail:** against the starting commit, in a separate worktree, all five fail: the channel holds no answer.

### C3

- **Check:** the last case of the same file, and the case of `questAnswersBackground.test.ts` that stops the quest's own thread.
- **Shown able to fail:** in separate worktrees, without the check for unfinished work the first fails; without the check that a stopped thread is an errand the second fails.

### C4

| Check | Command | Result |
| --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | 324 files passed, 5 skipped; 2678 tests passed, 57 skipped |
| Quest answer tests, with the case added after that run | the same, on `packages/service/test/work/questAnswers` | 23 passed |
| Typecheck | `bunx tsc --noEmit` in `packages/service` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

- **Shown able to fail:** the C3 cases are part of these runs.

## Not proven

None of the claims. Not run: a real harness and the running app.

## Reproduce

```sh
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run \
  packages/service/test/work/questAnswersEndedErrand.test.ts \
  packages/service/test/work/questAnswersBackground.test.ts
```

Rerun by the same agent from a clean shell: 12 passed.
