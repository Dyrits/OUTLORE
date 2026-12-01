# Proof: Fallback chain module (CHG-0855)

Branch `mission/architecture-audit-7d3fc69b` on `origin/main` (`a2c3745f`).

## Claims

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| C1 | One walk advances the step and passes over the current runner, a removed account, and a Companion that cannot read waiting images for both thread backups and Ritual fallbacks. | `packages/service/test/work/fallbackChain.test.ts`: 4 parameterised tests covering both sources (`thread backups` and `Ritual fallbacks`) pass against real SQLite. | proven |
| C2 | A Ritual run errand follows only its Ritual's chain and never falls through to its own `threads.backups`. | `packages/service/test/work/fallbackChain.test.ts`: test populates `threads.backups` on an underway run errand with an empty Ritual list and verifies `fallBackAfterFailure` marks the run `Failed` without switching runners. | proven |
| C3 | Falling back at an account budget (`fallBackAtBudget`) passes over backups on the same harness and account and takes one on another account or harness. | `packages/service/test/work/fallbackChain.test.ts` (1 test) and `packages/service/test/work/accountBudgets.test.ts` (14 tests) pass. | proven |
| C4 | Existing backup, Ritual run, failed-turn, and budget behaviours are preserved without schema migration. | `backups.test.ts`, `ritualRuns.test.ts`, `accountBudgets.test.ts`, `failedTurns.test.ts`, `defaultBackups.test.ts`, and `suggestionBackups.test.ts` pass unchanged (6 files, 38 tests). | proven (existing tests, unchanged) |

## Checks

- `bun run check`: 1,616 files checked, 0 errors (6 pre-existing warnings in `documentation/architecture-audit/*.html`).
- `bun run typecheck`: all 7 workspaces (`desktop`, `@outlore/channel`, `@outlore/relay`, `@outlore/controller`, `@outlore/contracts`, `app`, `@outlore/service`) exited 0.
- `bun run test -- packages/service/test/work/fallbackChain.test.ts packages/service/test/work/backups.test.ts packages/service/test/work/ritualRuns.test.ts packages/service/test/work/accountBudgets.test.ts packages/service/test/work/failedTurns.test.ts packages/service/test/work/defaultBackups.test.ts packages/service/test/work/suggestionBackups.test.ts`: 7 files passed, 44 tests passed, 0 failed.
- Not run: the full repository test suite (deferred to the parent thread's integration merge).
