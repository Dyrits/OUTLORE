# Proof: one set of column buttons and one rule for a request's source

- **Verdict:** proven
- **Work:** staged tree on `main` at 464c9779
- **Agreement:** the "Also noted" items of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html): column header buttons, and the "host only / device only" rule
- **Environment:** Linux, Node 22, the repository's `node_modules`, the service and contracts tests under Electron
- **Date:** 2026-12-23

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The quest and errand columns draw the same buttons, with the same labels, from one component | the review | proven |
| C2 | A request from the wrong side is refused with the same message, from one rule | the review | proven |
| C3 | The rest behaves as before | existing behavior | proven |

## Evidence

### C1

- **Check:** the cases of `apps/app/test/shell` that press the column buttons by their labels.
- **Shown able to fail:** in a separate worktree, with the Fold button's label changed, 9 cases fail.

### C2

- **Check:** the last case of `packages/contracts/test/phoneWire.test.ts`, on `sourceRefusalOf`, which `remote/frames.ts` and `work/requestAuthority.ts` both call.
- **Shown able to fail:** in a separate worktree, with the host-only refusal dropped, it fails.

### C3

| Check | Command | Result |
| --- | --- | --- |
| Service and contracts tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service packages/contracts` | 334 files passed, 5 skipped; 2736 tests passed, 57 skipped |
| App and desktop tests | `node node_modules/vitest/vitest.mjs run apps/app apps/desktop` | 332 files; 2555 passed, 7 skipped |
| Typecheck | `bunx tsc --noEmit` in `packages/contracts`, `packages/service`, `apps/app` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

- **Shown able to fail:** the C1 and C2 cases are part of these runs.

## Not proven

None of the claims. Not run: the running app.

## Reproduce

```sh
node node_modules/vitest/vitest.mjs run apps/app/test/shell
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/contracts
```

Rerun by the same agent from a clean shell: 731 and 64 tests passed.
