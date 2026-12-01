# Handoff: The wake restart-key fix after CodeRabbit's review of PR 12

Supersedes: `2026-12-01-1346-wake-restart-key.md`
Workspace: OUTLORE repository, branch `fix/wake-restart-key` (worktree `.worktrees/wake-restart-key`), rebased onto `origin/main` at `d11269a5`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Merge pull request 12: a Claude Code wake after a background command no longer fails with "The harness process that woke this thread is no longer available." when only the connector tools changed, and a wake still fails when its access changed.

## State

- The branch was rebased onto `origin/main` at `d11269a5` (backup ref `refs/rebase-backup/fix-wake-restart-key` at `181fc886`, the commit the remote holds); CodeRabbit's test commit (`Test exited-process wake failures and deferred harness restarts after restart-key changes`) is kept. Verified: `git log` shows both, and `origin/main` is an ancestor.
- CodeRabbit's one finding (minor: a wake could run under older, looser permission and sandbox settings than the stricter ones the turn records) was accepted as Adjust by the owner (2026-12-01). `HarnessProtocol.wakeKeyOf` is new, `ProcessEntry.wakeKey` holds it, `acquire` compares it for a wake, and Claude Code's leaves out only `access.connectorTools` (`wakeKeyPartsOf` in `claude.ts`). Verified: read.
- Tests: the pool and run files pass (28), `test/harness/claude*` passes (62, 5 skipped); two mutations of `acquire` each fail the matching new test (the proof records both). Verified: run 2026-12-01. Assumed: the 7-workspace typecheck and the full suite pass; the commit hook runs them.
- Proof `documentation/verification/2026-12-01-wake-restart-key.md`; CHG-0861 in `documentation/changelog/0.2.15-Pre-Alpha.md` rewritten for the narrower fix.
- Still open: a live background command after a connector changed state (C3, unproven), and whether a wake whose process really exited should end quietly.

## Decisions

- Adjust, not Decline (owner, 2026-12-01): a wake keeps its process only when the access arguments are unchanged, so a tightened permission mode is never run under the older looser one.

## Next

1. Push the rebased branch with `--force-with-lease` against `181fc886` (the owner approves), then reply to CodeRabbit's finding on the PR.
2. A live background command after a connector changed state.
3. Decide the quieter outcome for an exited-process wake.

## Open questions

Whether the quieter outcome for an exited-process wake is wanted. The owner decides.

## Sources

- [Changelog entry CHG-0861](../../documentation/changelog/0.2.15-Pre-Alpha.md)
- [Proof](../../documentation/verification/2026-12-01-wake-restart-key.md)
- [Superseded handoff](./2026-12-01-1346-wake-restart-key.md)
- `packages/service/src/harness/harnessProcesses.ts`, `harnessProtocol.ts`, `claude.ts`, `packages/service/test/harness/harnessProcesses.test.ts`
- Pull request 12: https://github.com/Dyrits/OUTLORE/pull/12
