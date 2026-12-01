# Handoff: A background wake keeps its process when the restart key changed

Supersedes: none
Workspace: OUTLORE repository, branch `fix/wake-restart-key` (worktree `.worktrees/wake-restart-key`), branched from `origin/main` at `d5c93ecc`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Stop the failure "The harness process that woke this thread is no longer available." for a Claude Code wake after a background command. Done means the fix is merged, and a live background command after a connector changed state no longer fails the thread.

## State

- Commit `Keep a background wake's process when the thread's restart key has changed (CHG-0861)` (`d68d2025`) holds the fix, CHG-0861 in `documentation/changelog/0.2.15-Pre-Alpha.md`, the proof `documentation/verification/2026-12-01-wake-restart-key.md` and a work-in-progress entry. Verified: the commit exists on `fix/wake-restart-key`, rebased onto `origin/main` at `d5c93ecc` with the changelog conflict resolved (CHG-0821, CHG-0822, then CHG-0861).
- Cause: `acquire` in `packages/service/src/harness/harnessProcesses.ts` closed a live process when its restart key differed, and a wake's key is rebuilt from the thread's current connector snapshot and access. The fix skips the key comparison for a wake; only an exited process counts as gone. Verified: the new test fails with the old condition (mutation) and passes with the fix.
- Checks: the two pool test files pass on the rebased tip (25 tests, verified 2026-12-01); the pre-commit hook (Biome, 7-workspace typecheck, related tests) passed on the commit before the rebase. Assumed: the full test suite, which was not run.
- The cause is inferred from the code and the connector state that changed between turns; no live background command was run (assumed, C3 of the proof is unproven).
- Left as it was: a wake whose process really exited (crash, restart, the 1-hour background hold) still fails with the same message, and an idle close that fires while a wake is being admitted is a rare window.
- The worktree's branch tracks `origin/main`; push with an explicit `-u origin fix/wake-restart-key`.

## Decisions

- The fix goes on its own branch from `main`, not on `fix/connectors`, which carried unrelated connector commits (the owner asked for a PR).
- CHG-0861 was chosen to stay clear of the numbers held by unmerged architecture audit branches (CHG-0831 to CHG-0860).

## Next

1. Push `fix/wake-restart-key` and open the pull request (the owner approves each).
2. On a live thread, start a background command, change a connector's state, let the command end, and confirm the wake runs.
3. Decide whether a wake whose process really exited should end quietly with a thread note instead of a red failed turn.

## Open questions

Whether the quieter outcome for an exited process is wanted (item 3). The owner decides.

## Sources

- [Changelog entry CHG-0861](../../documentation/changelog/0.2.15-Pre-Alpha.md)
- [Proof](../../documentation/verification/2026-12-01-wake-restart-key.md)
- `packages/service/src/harness/harnessProcesses.ts`, `packages/service/test/harness/harnessProcesses.test.ts`, `packages/service/src/harness/claude.ts` (`restartKeyOf`)
- [Related: Retry after a failed wake](2026-11-30-2121-retry-failed-wake.md)
