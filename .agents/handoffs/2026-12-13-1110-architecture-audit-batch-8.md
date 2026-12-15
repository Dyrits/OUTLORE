# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: `2026-12-13-1035-architecture-audit-batch-7.md`
Workspace: Dyrits/OUTLORE, `main`; a batch is built on its own `worktree/arch-bN` branch under `.worktrees/`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batches 1 to 6 are merged (pull requests 38, 40, 41, 42, 43, 44). Verified: `gh pr view`; `main` was `47c47fbb` on 2026-12-13.
- Batch 7 (candidates 9 and 14, CHG-1013 and CHG-1014) is pushed to `claude/project-thread-gsthbm` as its own pull request against `main`. Proof: `documentation/verification/2026-12-13-screen-and-sessions.md`, proven by tests (verified: run; 5,443 passed, 28 skipped; 15 breakages caught).
- The live app was not run for batches 3 to 7.
- Met in part, as their records say: candidates 5, 6, 7, 9, 13 (callbacks still passed down through 40 files) and 14 (`useNewOutpostForm` and `useAttachments` untested).
- Batch 8 (candidates 8 and 12) is not started.

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates, on 2026-12-10 said "Go with the next batches", and on 2026-12-13 "You can go with next batch."
- One open pull request at a time on `claude/project-thread-gsthbm`: a batch is pushed once the one before it is merged, rebased onto `main` first. Never merge a pull request.
- The owner chose on 2026-12-11 that both windows open a quest on the quest itself, not on its last errand.
- A pull request's proof record names no local branch: its worktree command uses `HEAD`, and its script stops when the type check, lint or unbroken run fails, when a suite fails to load, on unhandled errors and when a breakage fails no test (reviewers found each on pull requests 41 to 44).
- GitHub's check runs on Linux: run `bun run test` on macOS before trusting a change to folder paths.
- The owner asked for a CodeRabbit review on pull requests 42 and 43 (`@coderabbitai review`). Do not watch for its answer.
- The audit's smaller items go with the batch that touches their files.

## Next

1. Batch 8: the Companion chain and the write seam (candidates 8 and 12). The audit ordered it after pull request 37; check where that stands first.
2. Then batch 9 (desktop bridge, candidate 15).

## Open questions

- Whether the Inbox and the Channels should list the same things (they differ on a missing folder, a Companion's question, and a question left on a quest marked done). The owner.
- Whether to finish candidate 13 by passing the open-a-quest and open-an-errand callbacks through a shared context. The owner.
- Batch 9: whether the desktop's relative imports are needed by its build, against decision records 0004 and 0018. The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html`
- `documentation/verification/2026-12-13-screen-and-sessions.md`
- `documentation/changelog/0.4.0-Experimental.md` (CHG-1006 to CHG-1014), `documentation/work-in-progress.md`
