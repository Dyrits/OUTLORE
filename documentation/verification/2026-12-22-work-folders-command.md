# Proof: commands and background work leave the work folder

- **Verdict:** proven
- **Work:** staged tree on `main` at 5a75c1fb, the first half of CHG-1057
- **Agreement:** candidate 8 of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), delivered in two parts so that each stays under the reviewer's limit of 100 files
- **Environment:** Linux, Node 22, the repository's `node_modules`, the service tests under Electron
- **Date:** 2026-12-22

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The five moved files differ from their old selves only in import and re-export statements | agreement | proven |
| C2 | The service and the desktop behave as before | existing behavior | proven |
| C3 | No file imports itself back through others, and no two folders of `src/` need each other | architecture | proven |

## Evidence

### C1

- **Check:** [`same-code.js`](2026-12-22-work-folders-command/same-code.js.txt) parses each renamed file, and each file edited in place, and its version at the starting commit with TypeScript, drops the import and re-export declarations, and compares what TypeScript prints back without comments. Strings and templates are compared as written.
- **Shown able to fail:** in a separate worktree, one added line in `command/commands.ts` is reported, and so is a URL changed inside a template in `work/outpostRepositories.ts`.
- **Result:** 5 moved, none with other changes; no file edited in place with other changes.

### C2

| Check | Command | Result |
| --- | --- | --- |
| Service tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service` | 323 files passed, 5 skipped; 2672 tests passed, 57 skipped |
| Desktop tests | `node node_modules/vitest/vitest.mjs run apps/desktop` | 182 passed, 3 skipped |
| Typecheck | `bunx tsc --noEmit` in `packages/service`, `bunx tsc -p apps/desktop --noEmit` | pass |
| Desktop build, which bundles the service | `bun run build` in `apps/desktop` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

- **Shown able to fail:** in a separate worktree, one export removed from `command/index.ts`: the typecheck fails.

### C3

- **Check:** `test/layout/importCycles.test.ts`, part of the service run above.
- **Shown able to fail:** in a separate worktree, `command/followUps.ts` made to load `work/index.ts`: both ring tests fail.

## Not proven

None of the claims. Not run: the Electron window, a live model.

## Reproduce

```sh
node - 5a75c1fb < documentation/verification/2026-12-22-work-folders-command/same-code.js.txt
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run packages/service
```

Rerun by the same agent from a clean shell: the comparison and the layout tests gave the same results.

CodeRabbit's review found that the first comparison script read `//` inside a string as a comment. It is replaced by the parsed comparison above, which gives the same result.
