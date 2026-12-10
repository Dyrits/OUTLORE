# Handoff: pull request 36's review fixed

Supersedes: `2026-12-09-1600-review-feedback.md`
Workspace: Outlore, branch `worktree/review-feedback` in `.worktrees/realm-dots`, published as `origin/claude/review-fixes-1796828244` for [pull request 36](https://github.com/Dyrits/OUTLORE/pull/36) against `main`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit an older handoff.

## Goal

Bring the fixes of the open review findings to `main`. Done means pull request 36 is merged after the owner's say and the owner's live checks are done.

## State

- **Built**: the fixes of the superseded handoff; CodeRabbit's seven line findings, one nitpick and architecture finding A on the pull request (CHG-1001). Two sets of fixes, `fb1c6fb0` and the owner's pushed `196cec6b`, `ac2e4c5f`, `c40b813e`, were merged, the pushed code winning.
- **Checks** (verified by running on the merged tree): Biome exit 0; typecheck 7 of 7; `bun run test` 645 files and 5,353 tests passed, 28 skipped; web and Android bundles export; 48 checks pass in Chromium. Details in [the proof](../../documentation/verification/2026-12-08-review-feedback.md).
- **Replies** on the seven line findings and a summary are posted on the pull request.
- **Not done**: a review of the merged fixes (asked for by the owner on 2026-12-10); any live run, two windows or computers, Android, a screen reader, a real Claude Code process; the owner checks 18#4768258995, 18#4768259064, 18#4769848057.

## Decisions

- The owner asked to push the work done (2026-12-10).
- Nothing is merged without asking.

## Next

1. Review the merged fixes.
2. The owner's say on a limit of watch links per paired device, and on merging.
3. Split `harnessProcesses.ts`, `presetSession.test.ts` and `questAnswers.test.ts` (past 256 lines).
4. Change numbers: CHG-1000 is on `claude/project-thread-gsthbm`, not yet merged; the next free one is CHG-1002.

## Open questions

- Connector removal erases the Vault entry before marking the connector forgotten (`packages/service/src/work/connectorHandlers.ts:51-56`); read, not reproduced.
- A reported errand's state goes from Fulfilled back to Resting after a background wake that reports nothing (`work/lifecycle.ts`, `endTurn`); read, not changed.

## Sources

- `documentation/verification/2026-12-08-review-feedback.md` and its folder
- `documentation/changelog/0.3.1-Experimental.md` (CHG-0993 to CHG-0999, CHG-1001)
- `documentation/capabilities/realm-workspaces/` (`blueprint.md`, task 29)
- `documentation/work-in-progress.md`
