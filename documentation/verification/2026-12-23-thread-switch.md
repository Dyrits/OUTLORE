# Proof: changing thread on a phone keeps the screen

- **Verdict:** proven
- **Work:** staged tree on `main` at 464c9779 (CHG-1058)
- **Agreement:** the suspected bug of the [2026-12-22 architecture review](../architecture-audit/architecture-audit-2026-12-22-0145.html), "changing thread might blank the screen for a moment"
- **Environment:** Linux, Node 22, the repository's `node_modules`; the conversation mounted on a stand-in page with a host that answers when the test says
- **Date:** 2026-12-23

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The thread on screen stays, still up to date, until the newly opened one has answered, then gives way to it | the report, code review | proven |
| C2 | A thread that cannot be read shows its error, and the thread before it stays dropped while the next one loads | existing behavior, code review | proven |
| C3 | The rest of the app behaves as before | existing behavior | proven |

## Evidence

### C1

- **Check:** the first three cases of `apps/app/test/conversation/conversationSwitch.test.ts`, which draw the real panes over a fake host: a quest, the same quest changing while the errand loads, and a Ritual whose screen stays while one of its runs loads.
- **Shown able to fail:** in a separate worktree: with nothing kept, all three fail; with the screen kept as a saved copy of the last answer (the first version of this work), the second fails; with the Ritual's screen decided by the new thread's answer alone, the third fails.

### C2

- **Check:** the last case of the same file.
- **Shown able to fail:** in a separate worktree, with the thread before still kept after a failed read, it fails.

### C3

| Check | Command | Result |
| --- | --- | --- |
| App tests | `node node_modules/vitest/vitest.mjs run apps/app` | 308 files; 2377 passed, 4 skipped |
| Typecheck | `bunx tsc --noEmit` in `apps/app` | pass |
| Lint | `npx biome check` | 6 warnings and 1 info, in files this work does not change |

- **Shown able to fail:** the C1 and C2 cases are part of this run.

## Not proven

None of the claims. Not run: a phone device and the running app, where the local service answers too fast to watch.

## Reproduce

```sh
node node_modules/vitest/vitest.mjs run apps/app/test/conversation/conversationSwitch.test.ts
```

Rerun by the same agent from a clean shell: four cases passed.
