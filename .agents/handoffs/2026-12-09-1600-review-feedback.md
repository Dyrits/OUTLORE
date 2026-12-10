# Handoff: the open review findings, fixed on top of `main`

Supersedes: `2026-12-08-2030-realm-crests-and-dot.md`
Workspace: Outlore, branch `worktree/review-feedback` in `.worktrees/realm-dots`, published as `origin/claude/review-fixes-1796828244` with a pull request against `main`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit an older handoff.

## Goal

Fix the review findings left open on the repository's pull requests, with the verification the owner asked for, and bring them to `main`. Done means the pull request is merged after the owner's say and the owner's live checks are done.

## State

- **Built** (verified by `git log origin/main..HEAD`): commits on `origin/main` at `7e522c3a`: watch links held apart from full connections, background work ended by every halt, a quest's answer posted after a late errand report, the notch fix, focus and comment reveal in the quest column, archived errands not reopened, the budget editor from a channel card, menu arrow keys, the phone's chooser as a dialog, the preset draft fix, the phone's write error, the size-rule splits, and the corrected records and proof scripts.
- **Checks** (verified by running after the rebase): Biome exit 0; typecheck 7 of 7; `bun run test` 639 files and 5,339 tests passed, 28 skipped; web and Android bundles export; every mutation script's mutations fail their tests; 43 checks pass in Chromium. Details in [the proof](../../documentation/verification/2026-12-08-review-feedback.md).
- **Where the owner's own fixes won** (verified): `ba1236f6` and `1e443006` made the release probe, the recount retry, the ring color (`accentText`), the dimmed art and the fold's `aria-expanded` first; four of this work's commits that did the same were dropped in the rebase.
- **Not done**: any live run, two windows or computers, Android, a screen reader, a real Claude Code process; replies on the review comments (see Next); the three owner checks 18#4768258995, 18#4768259064, 18#4769848057.

## Decisions

- Where two fixes of one finding met, the owner's merged commit was kept (the rebase, 2026-12-09).
- Every halt ends background work, not only Stop; each window's watch link coexists with the others (owner, 2026-12-09, "Do as you see fit").
- Replies on the review comments are shown to the owner before they are posted, and posting a reply resolves no thread (owner's rules for this work).
- Nothing is merged without asking.

## Next

1. The owner's say on the pull request, and CodeRabbit's review of it.
2. The replies on the review comments, regenerated from the proof's counts and the dispositions in the project conversation.
3. Split `harnessProcesses.ts`, `presetSession.test.ts` and `questAnswers.test.ts` (grown past 256 lines).
4. Tasks 58 and 59 are the only Proposed tasks of the Realm revision; 59 closes it and is blocked by 16, 27, 43, 52 and 57.

## Open questions

- Connector removal erases the Vault entry before marking the connector forgotten (`packages/service/src/work/connectorHandlers.ts:51-56`); read, not reproduced, not in the plan.
- Icon colors per theme on the desktop: in the blueprint, not built (owner).
- Whether Cloudflare closes a WebSocket silent for 120 s (a deployed relay).

## Sources

- `documentation/verification/2026-12-08-review-feedback.md` and its folder
- `documentation/changelog/0.3.1-Experimental.md` (CHG-0993 to CHG-0998)
- `documentation/capabilities/realm-workspaces/` (`blueprint.md`, `specifications.md`, tasks 29, 45 and 55)
- `documentation/work-in-progress.md`
