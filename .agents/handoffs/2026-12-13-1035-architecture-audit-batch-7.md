# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: `2026-12-11-2058-architecture-audit-batch-6.md`
Workspace: Dyrits/OUTLORE, `main`; a batch is built on its own `worktree/arch-bN` branch under `.worktrees/`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batches 1 to 5 are merged (pull requests 38, 40, 41, 42, 43). Verified: `gh pr view`; `main` was `fa29163b` on 2026-12-13.
- Batch 6 (candidates 7 and 13, CHG-1011 and CHG-1012) is pushed to `claude/project-thread-gsthbm` as its own pull request against `main`. Proof: `documentation/verification/2026-12-11-view-memory.md`, proven by tests, rerun after the rebase (verified: run; 5,417 passed, 28 skipped).
- The same pull request answers CodeRabbit's three comments on pull request 43: a proof run stops on a failing unbroken run and on differing screen traces, and this handoff replaces the outdated one.
- The live app was not run for batches 3 to 6.
- Candidate 13 is met in part: the callbacks `onOpenMission` and `onOpenThread` are still passed down by props in 40 files. Candidates 5, 6 and 7 are met in part as their records say.
- Batch 7 (candidates 9 and 14) is not started.

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates, on 2026-12-10 said "Go with the next batches", and on 2026-12-13 "You can go with next batch."
- One open pull request at a time on `claude/project-thread-gsthbm`: a batch is pushed once the one before it is merged, rebased onto `main` first. Never merge a pull request.
- The owner chose on 2026-12-11 that both windows open a quest on the quest itself, not on its last errand.
- A pull request's proof record names no local branch: its worktree command uses `HEAD`, and its script runs the tests with `bun run test`, stops when the unbroken run fails, when a suite fails to load, on unhandled errors and when a breakage fails no test (reviewers found each on pull requests 41 to 43).
- GitHub's check runs on Linux: run `bun run test` on macOS before trusting a change to folder paths.
- The batch 5 screen tests replace modules, which the conventions rule out for repository tests, so they are kept with its proof.
- The owner asked for a CodeRabbit review on pull requests 42 and 43 (`@coderabbitai review`); it skips them otherwise. Do not watch for its answer.
- The audit's smaller items go with the batch that touches their files.

## Next

1. Batch 7: where the app runs, the terminal, the host connection (candidates 9 and 14). Read `apps/app/AGENTS.md` first. Check the audit's terminal claim (the phone may be offered a terminal that renders nothing) on a phone build or its tests before fixing it.
2. Then batch 8 (Companion chain and write seam, candidates 8 and 12) and batch 9 (desktop bridge, candidate 15).

## Open questions

- Whether the Inbox and the Channels should list the same things (they differ on a missing folder, a Companion's question, and a question left on a quest marked done). The owner.
- Whether to finish candidate 13 by passing the open-a-quest and open-an-errand callbacks through a shared context. The owner.
- Batch 9: whether the desktop's relative imports are needed by its build, against decision records 0004 and 0018. The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html` (commit `e5108454` on the local branch `worktree/arch-audit` if absent from the checkout)
- `documentation/verification/2026-12-11-view-memory.md`, `documentation/verification/2026-12-11-window-composition.md`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-1006 to CHG-1012), `documentation/work-in-progress.md`
