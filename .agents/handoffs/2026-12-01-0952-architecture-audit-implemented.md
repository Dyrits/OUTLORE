# Handoff: Architecture audit of 2026-12-01, six candidates implemented

Supersedes: `2026-12-01-0925-architecture-audit.md`
Workspace: OUTLORE repository, branch `refactor/architecture-audit-2026-12-01` (worktree `.worktrees/architecture-audit-2026-12-01`), based on `origin/main` at `a2c3745f`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Implement the audit candidates that do not collide with other branches, on one branch for one pull request.
Done means the branch is reviewed and merged, and the held-back candidates are picked up or dropped.

## State

- Six commits on the branch, one per candidate: `51740baa` thread status module and Chronicle unread predicate (CHG-0830, CHG-0831), `c123cf21` thread kind module (CHG-0835), `361ce59c` harness containment and facts on the definition (CHG-0840), `b6b80fc7` fallback chain module (CHG-0855), `60b9192b` Companion preset editing session (CHG-0845), `2512d790` read cache identity (CHG-0850). Verified: `git log`.
- Verified on the integrated tip, run in this session: `bun run check` 0 errors; `bun run typecheck` 7 of 7 workspaces; `CI=1 bunx vitest run` 460 files passed (4 skipped), 4,020 tests passed (30 skipped), 0 failed.
- All entries sit in `documentation/changelog/0.2.15-Pre-Alpha.md`; `0.2.14-Pre-Alpha.md` is unchanged from `origin/main`. Each candidate has a note in `documentation/verification/2026-12-01-*.md`.
- Findings fixed on the way: Failed thread later held by a budget showed Retry that the service refused (reproduced in `failedTurns.test.ts`, fixed by `canRetry`); Vault probed 4 of 12 harnesses (latent fail-open); a cache key collision in `unstartedErrandWarning.tsx`.
- Integration conflicts were resolved by hand in `turns.ts`, `workshopCompanions.tsx`, `permissionsSetting.tsx` (a `useServiceQuery` call added on `main` after an errand's base, fixed at typecheck) and the changelog. Verified by the full run above.
- Not done: no live desktop or phone click-through (Retry button, preset editors, cache sharing); the checks above are automated only. The review stage was a self-check of file sizes and `git diff --check`, not an independent two-axis review.
- Files still over 256 lines in the diff: `presetSession.test.ts` (270, new); the others were already over the limit before this work and received one-line edits.
- Not on `main` yet: this branch is not merged.

## Decisions

- Held back to avoid overlap with `fix/connectors` and `feat/connector-gaps-api-key-fixes`: connector health and provider account (candidates 3 and 4 of the report). Recorded in the quest journal.
- Held back as overlapping the implemented ones: thread fence and restart key (harness), thread opening (kind and status), navigation (preset session). The two Speculative candidates are untouched.
- Changelog entries go in `0.2.15-Pre-Alpha.md` because `0.2.14-Pre-Alpha` is already tagged.

## Next

1. Open the pull request from this branch and let CI run; do the live click-through listed under State.
2. After merge, re-measure and pick up the held-back candidates in the report: connector health and provider account once the connector branches land, then thread opening, thread fence, restart key, navigation.
3. Delete the branch and worktree after merge.

## Open questions

- Whether the owner wants the held-back candidates in the same series or one pull request each.

## Sources

- [Audit report](../../documentation/architecture-audit/architecture-audit-2026-12-01-0910.html)
- [Changelog](../../documentation/changelog/0.2.15-Pre-Alpha.md)
- Verification notes: `documentation/verification/2026-12-01-thread-status-module.md`, `-thread-kind-module.md`, `-harness-facts-on-definition.md`, `-fallback-chain.md`, `-preset-session.md`, `-read-cache-identity.md`
