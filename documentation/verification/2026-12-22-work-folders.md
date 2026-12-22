# Proof: four groups of the service leave the work folder

- **Verdict:** proven
- **Work:** staged tree on `iterate/column-memory` (CHG-1057). The `command/` part was then delivered first, with its [own proof](2026-12-22-work-folders-command.md), so that each review stays under 100 files.
- **Agreement:** candidate 8 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html)
- **Environment:** Linux, Node 22, the repository's `node_modules`, the service tests under Electron
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The 17 moved files differ from their old selves only in import and re-export declarations and comments | agreement | proven |
| C2 | The service and the desktop behave as before | existing behavior | proven |
| C3 | No file imports itself back through others, and no two folders of `src/` need each other | architecture | proven |
| C4 | The terminal change of the README recording patch still applies | existing behavior | proven |

## Evidence

### C1

- **Check:** [`same-code.js`](2026-12-22-work-folders/same-code.js.txt) parses each renamed file, and each file edited in place, and its version at the starting commit with TypeScript, drops the import and re-export declarations, and compares what TypeScript prints back without comments. Strings and templates are compared as written.
- **Shown able to fail:** in a separate worktree, one added line in `terminals/terminals.ts` is reported, and so is a URL changed inside a template in `work/outpostRepositories.ts`.
- **Result:** 17 moved, none with other changes; no file edited in place with other changes.

### C2

| Check | Command | Result |
| --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | 323 files passed, 5 skipped; 2672 tests passed, 57 skipped |
| Desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | 182 passed, 3 skipped |
| Typecheck | `bunx tsc --noEmit` in `packages/service`, `bunx tsc -p apps/desktop --noEmit` | pass |
| Desktop build, which bundles the service | `bun run build` in `apps/desktop` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

- **Shown able to fail:** in a separate worktree, one export removed from `command/index.ts`: the typecheck fails.
- The service suite ran before the two comment edits of this work; C1 covers that they change no code.

### C3

- **Check:** `test/layout/importCycles.test.ts`, part of the service run above.
- **Shown able to fail:** in a separate worktree, `command/followUps.ts` made to load `work/index.ts`: both ring tests fail.

### C4

- **Check:** `git apply --check --include=packages/service/src/terminals/terminalSessions.ts documentation/readme/recording/demo-harness.patch`
- **Shown able to fail:** the patch as it was, naming `work/terminalSessions.ts`, reports the file missing.
- **Result:** applies.

## Not proven

None of the claims. The recording patch as a whole does not apply, on `main` either: its `fakeHarness.ts` hunk is stale, which this work does not touch. Not run: the Electron window, a live model.

## Reproduce

```sh
node - <starting commit> < documentation/verification/2026-12-22-work-folders/same-code.js.txt
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service
```

Reproduced by the same agent: the comparison and the layout tests from a clean shell gave the same results.

CodeRabbit's review of the first part found that the earlier comparison script read `//` inside a string as a comment. The parsed comparison above replaces it and gives the same result from 5a75c1fb.
