# Verification: a wake keeps its process when the restart key changed (CHG-0861)

Date: 2026-12-01. Overall: C1 proven, C2 proven, C3 unproven (no live run).

## Claims

- **C1.** A background-wake turn whose restart key differs from its process's key runs on that live process instead of failing. Source: the owner's report and `acquire` in `packages/service/src/harness/harnessProcesses.ts`.
- **C2.** A wake whose process has exited still fails, and a turn with a prompt still restarts a process whose key changed. Source: the existing tests "fails a background turn if the process that signalled the wake has exited" and "restarts the process when the restart key changes".
- **C3.** In the app, a background command that ends after a connector changed state no longer fails the thread. Source: the owner's report.

## Evidence

- C1: `bunx vitest run test/harness/harnessProcesses.test.ts -t "restart key has changed"` in `packages/service`. Before the change: 1 failed (`expect(outcome._tag).toBe("Success")` received `Failure`), 19 skipped. After: passes.
- C2: the same file and `test/harness/harnessRuns.test.ts` pass, 25 tests.
- C3: no live run; the cause is read from `acquire` and `restartKeyOf` in `claude.ts`, whose key holds `access.connectorTools`, the snapshot taken when each turn's scope opens (`turnRunner.ts`).

## Reproduce

```
cd packages/service
bunx vitest run test/harness/harnessProcesses.test.ts test/harness/harnessRuns.test.ts
```

Mutation, run in this worktree: with the condition put back to `existing.key !== key`, the new test failed (`expect(outcome._tag).toBe("Success")`), and with the fix restored 20 tests passed. The proof was rerun from the worktree: 25 tests passed in the two files.

To see C1 fail, restore the line `if (existing !== undefined && (existing.key !== key || existing.connection.hasExited())) close(runKey);` in `acquire` and rerun.
