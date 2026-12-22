# Proof: the two small races of browser access are closed

- **Verdict:** not proven overall: the remote tests pass without their waits; neither narrow window is forced by a test.
- **Work:** the commit that adds this record, on `iterate/remote-races`
- **Agreement:** CHG-1043 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md)
- **Environment:** Linux cloud container
- **Date:** 2026-12-22

## Claims

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C1 | The remote tests no longer need to wait before turning pairing on | `browserDevice.test.ts` and `directPath.test.ts` run six times without the waits: 14 tests passed each time, with no retry | proven |
| C2 | A switch turned on between the runtime reading its settings and waiting is heard | read in `remote/hostRuntime.ts`: `settingsChanged` compares the generation before it subscribes, with nothing yielding between | unproven |
| C3 | The desktop link keeps the host's first announcement | read in `packages/controller/src/hostOpening.ts` (`tapChannel`), which `remote/controller.ts` uses through `resumeHost` | unproven |

## Evidence

- C1 shown able to fail: in a separate worktree, with the runtime's listener for the switch removed, "tells an offline host from a disconnected browser" failed.
- `bunx tsc --noEmit` in `packages/service` and `npx biome check` pass (6 warnings and 1 info, all there before). No production code changes.
- Reproduced: by the author; no subagent was used.

## Not proven

C2 and C3 would each need a seam that holds the code inside the window, which the fix does not call for.
