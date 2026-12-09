# Handoff: pull request 36's review fixed

Supersedes: `2026-12-09-1600-review-feedback.md`
Workspace: Outlore, branch `worktree/review-feedback` in `.worktrees/realm-dots`, published as `origin/claude/review-fixes-1796828244` for [pull request 36](https://github.com/Dyrits/OUTLORE/pull/36) against `main`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit an older handoff.

## Goal

Bring the fixes of the open review findings to `main`. Done means pull request 36 is merged after the owner's say and the owner's live checks are done.

## State

- **Built** (verified): the fixes of the superseded handoff, and CodeRabbit's seven findings and one nitpick on the pull request (CHG-1001), all of which held.
- **Checks** (verified by running): Biome exit 0; typecheck 7 of 7; `bun run test` 643 files and 5,348 tests passed, 28 skipped; web and Android bundles export; 48 checks pass in Chromium. Details in [the proof](../../documentation/verification/2026-12-08-review-feedback.md).
- **Publication**: at the time of writing the CHG-1001 commit is local. Check `git log origin/claude/review-fixes-1796828244..HEAD` before saying it is published.
- **Main**: `origin/main` at `a86b6a1c` (pull request 37, task 58, merged) is merged into the branch; its two conflicts were in the changelog and `work-in-progress.md`.
- **Not done**: any live run, two windows or computers, Android, a screen reader, a real Claude Code process; replies on the review comments; the owner checks 18#4768258995, 18#4768259064, 18#4769848057.

## Decisions

- A push to the pull request's branch needs the owner's typed approval.
- Replies on the review comments are held until pull request 36 is merged, and are shown to the owner before they are posted.
- Nothing is merged without asking.

## Next

1. The owner's typed yes to push, then CodeRabbit's review of the new commit.
2. The owner's say on merging.
3. The replies, after the merge.
4. Split `harnessProcesses.ts`, `presetSession.test.ts` and `questAnswers.test.ts` (past 256 lines; none grew in CHG-1001).
5. Change numbers: CHG-1000 is on `claude/project-thread-gsthbm`, not yet merged; the next free one is CHG-1002.

## Open questions

- Connector removal erases the Vault entry before marking the connector forgotten (`packages/service/src/work/connectorHandlers.ts:51-56`); read, not reproduced.
- A reported errand's state goes from Fulfilled back to Resting after a background wake that reports nothing (`work/lifecycle.ts`, `endTurn`); read, not changed.

## Sources

- `documentation/verification/2026-12-08-review-feedback.md` and its folder
- `documentation/changelog/0.3.1-Experimental.md` (CHG-0993 to CHG-0998, CHG-1001)
- `documentation/capabilities/realm-workspaces/` (`blueprint.md`, task 29)
- `documentation/work-in-progress.md`
