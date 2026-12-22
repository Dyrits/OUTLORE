# Proof: a turn that never counted gives its context back

- **Verdict:** proven for the service on the fake harness
- **Work:** working tree on the branch of pull request 63
- **Agreement:** candidate 3 of the [architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html); the rule already kept for quest answers, that context may repeat after a restart but is not lost
- **Environment:** Linux container; a throwaway service on the fake harness, driven over its own WebSocket and killed mid-turn
- **Date:** 2026-12-22

## Claims

| # | Claim | Verdict |
| --- | --- | --- |
| C1 | After a restart mid-turn, the next turn is told of the shared Companion answer again | proven |
| C2 | A turn that fails, or that a budget cuts short, gives that answer back | proven |
| C3 | Quest answers are still marked as taken, given back after a restart, and read once | proven |

## Evidence

| Claim | Check | Before or mutant | End state |
| --- | --- | --- | --- |
| C1 | `restart.js`: share an answer, kill the service during the turn told of it, start it on the same data, send a message | Starting commit: the next turn was not told | told, in two runs |
| C2 | `turnLoad.test.ts` | A mutant whose give-back skips the context fails the failed-turn and budget tests | 3 passed; the restart and budget tests also failed before the fix |
| C3 | `questAnswers.test.ts`, and the whole service suite | A mutant whose take leaves quest answers unmarked fails 3 of 15 | 320 files, 2663 passed, 57 skipped |

The suite ran before the failed-turn test was added to the new file, which passes on its own.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | pass, as above |
| Typecheck | `bunx tsc --noEmit` in `packages/service` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

## Not proven

None on the fake harness. Not run: a live harness, whose resumed session may already hold what is told again.

## Reproduce

```sh
cp documentation/verification/2026-12-22-channel-read/scratch-serve.ts.txt packages/service/scratch-serve.ts
bun build packages/service/scratch-serve.ts --target=node --format=esm --external node-pty --outfile apps/desktop/dist/scratch-serve.mjs
rm packages/service/scratch-serve.ts
mkdir -p /tmp/drive && cp documentation/verification/2026-12-22-restart-companion-context/restart.js.txt /tmp/drive/restart.js
node /tmp/drive/restart.js apps/desktop/dist/scratch-serve.mjs
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service/test/work/turnLoad.test.ts
```

## New files

`packages/service/test/work/turnLoad.test.ts`, and the script beside this proof.
