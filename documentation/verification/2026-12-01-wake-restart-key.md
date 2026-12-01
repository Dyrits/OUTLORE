# Verification: a wake keeps its process when only the connector tools changed (CHG-0861)

Date: 2026-12-01. Overall: C1 proven, C2 proven, C3 unproven (no live run).

## Claims

- **C1.** A background-wake turn whose connector tools differ from its process's runs on that live process instead of failing. Source: the owner's report and `acquire` in `packages/service/src/harness/harnessProcesses.ts`.
- **C2.** A wake whose process has exited, or whose access (the part of the key a wake must match) changed, still fails and closes the process; a turn with a prompt still restarts a process whose key changed. Added for CodeRabbit's finding on PR 12. Source: the existing tests "fails a background turn if the process that signalled the wake has exited" and "restarts the process when the restart key changes".
- **C3.** In the app, a background command that ends after a connector changed state no longer fails the thread. Source: the owner's report.

## Evidence

- C1: `bunx vitest run test/harness/harnessProcesses.test.ts -t "connector tools changed"` in `packages/service` passes. Under the mutation that makes a wake compare the whole key, it and the "restarts the process on the next prompted turn" test fail (2 failed).
- C2: "ends the process and fails a wake whose access changed" and the exited-process cases pass; under the mutation that makes a wake ignore the key, the access test fails (1 failed). The pool and run test files pass (28 tests) and `test/harness/claude*` passes (62 tests, 5 skipped).
- C3: no live run; the cause is read from `acquire` and `restartKeyOf` in `claude.ts`, whose key holds `access.connectorTools`, the snapshot taken when each turn's scope opens (`turnRunner.ts`).

## Reproduce

```
cd packages/service
bunx vitest run test/harness/harnessProcesses.test.ts test/harness/harnessRuns.test.ts
```

Mutations, run in this worktree on `acquire`'s `isKeyChanged`: replacing the wake branch `existing.wakeKey !== wakeKey` with `false` fails the access test; replacing it with `existing.key !== key` fails the connector-tools tests; the restored code passes all 23 tests of the file.
