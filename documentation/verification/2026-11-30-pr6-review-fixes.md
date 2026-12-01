# Proof: the findings of CodeRabbit's reviews of PR #6

- **Verdict:** proven by tests that failed before each fix; no window was used
- **Work:** branch `mission/companion-permissions-settings-b2049030`, rebased onto `main` at `aa11aaca` on 2026-12-01
- **Agreement:** CodeRabbit's reviews of PR #6, dispositions approved by the owner on 2026-11-30 and 2026-12-01, CHG-0820
- **Environment:** macOS, Vitest 5 (`bun run test`; `apps/app` by `bunx vitest run`); Biome and the workspace typecheck run by the pre-commit hook
- **Date:** 2026-12-01

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | At Auto with no sandbox the card says commands run without it and each one asks | review 1, action-approval specifications (Permission modes) | proven |
| C5 | A signed-out account offers no model; a signed-in account keeps its own | review 1 | proven |
| N2, N4 | A listing that began before its connector was removed writes neither the tools it listed nor the failed-listing mark, and its answer is ignored, so a connector installed again under the same id keeps its state | reviews 2 and 3 | proven |
| N5 | A secret is used, and a refreshed OAuth session saved, only while the installation the backend was opened for is still the current one | review 3 | proven for the use; the OAuth save guard has no test of its own |

## Evidence

- C1: `permissionModeCard.test.ts` failed with the old sentence.
- C5: `accountModels.test.ts`: `modelsOf` returned the harness's list for the signed-out account before the fix.
- N2, N4: `toolListingConcurrency.test.ts` (a stale `Listed` wrote the cache; a stale `Failed` set the mark; a listing begun after a removal still writes) and `listingFailure.test.ts` (the card of a connector removed and installed again under the same id stayed `Ready` after the stale refusal): the four guard tests failed with the guard sources removed on the rebased base (run 2026-12-01) and pass with them.
- N5: `toolListingConcurrency.test.ts` (the secret test): the server was called once with the guards removed and never with them.

## Findings that `main` already answers, and the two it does not

The reviews also raised findings on the connector code this branch carried. That code reached `main` through pull request 8, whose own review round fixed the same findings: CHG-0815 (the mark stays through an unreachable listing; a sign-in cannot outlive its connector), CHG-0816 (the downgrade hazard), CHG-0817 (overlapping listings publish what they did). This branch's earlier fixes for them were dropped in the rebase in favour of `main`'s. Two findings that round had not fixed — a listing that outlives its connector (reviews 2 and 3) and a secret used through a superseded backend (review 3) — are fixed here instead, ported onto `main`'s versions of `toolListing.ts`, `credentials.ts` and `connectors.ts`; their tests were ported with them and re-proven red on this base.
