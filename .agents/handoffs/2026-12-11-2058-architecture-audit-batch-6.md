# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: `2026-12-11-1702-architecture-audit-batch-5.md`
Workspace: Dyrits/OUTLORE, local branches `worktree/arch-b5` and `worktree/arch-b6` (worktrees `.worktrees/arch-b5`, `.worktrees/arch-b6`), stacked

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batches 1 to 3 are merged (pull requests 38, 40, 41). Batch 4 (candidates 10 and 11, CHG-1007 and CHG-1008) is pull request 42 against `main`, open on 2026-12-11. Verified: `gh pr create`; its `check` passed.
- Batch 5 (candidates 5 and 6, CHG-1009 and CHG-1010) is committed on `worktree/arch-b5`, stacked on batch 4 and not pushed. Proof: `documentation/verification/2026-12-11-window-composition.md`. Its proof script was changed afterwards to run the tests as the repository does and refuse load errors; that change has not been rerun, so the record's figures are from the earlier script.
- Batch 6 (candidates 7 and 13, CHG-1011 and CHG-1012) is committed on `worktree/arch-b6`, stacked on batch 5 and not pushed. Proof: `documentation/verification/2026-12-11-view-memory.md`, proven by tests; `bun run test` 5,417 passed, 28 skipped; type check clean; Biome 6 warnings and 1 info (verified: run).
- The live app was not run for batches 3 to 6.
- Candidate 13 is met in part: the callbacks `onOpenMission` and `onOpenThread` are still passed down by props in 40 files. Candidates 5, 6 and 7 are met in part as their records say.
- The owner chose on 2026-12-11 ("Do as you see best for now", after the coordinator offered it) that both windows open a quest on the quest itself, not on its last errand.

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates, and on 2026-12-10 said "Go with the next batches."
- One open pull request at a time on `claude/project-thread-gsthbm`: a batch is pushed once the one before it is merged, then rebased onto `main` first. Never merge a pull request.
- A pull request's proof record names no local branch: its worktree command uses `HEAD`, and its script runs the tests with `bun run test` and refuses suite load errors and unhandled errors (reviewers found both on pull request 41).
- GitHub's check runs on Linux: run `bun run test` on macOS before trusting a change to folder paths (a green check hid 13 macOS failures on pull request 41).
- The batch 5 screen tests replace modules, which the conventions rule out for repository tests, so they are kept with its proof.
- The owner does not want CodeRabbit reviews watched, because Gemini handles review feedback (reported by the project's coordinator on 2026-12-10).
- Batches left: 7 where the app runs, terminal and host connection (9, 14) · 8 Companion chain and write seam (8, 12) · 9 desktop bridge (15). The audit's smaller items go with the batch that touches their files.

## Next

1. Once pull request 42 is merged: rebase `worktree/arch-b5` onto `main`, rerun its proof script (`reproduce.sh` in a throwaway worktree), update its record's figures, push it and open its pull request.
2. Then the same for `worktree/arch-b6`.
3. Build batch 7. Read `apps/app/AGENTS.md` first.

## Open questions

- Whether the Inbox and the Channels should list the same things (they differ on a missing folder, a Companion's question, and a question left on a quest marked done). The owner.
- Whether to finish candidate 13 by passing the open-a-quest and open-an-errand callbacks through a shared context instead of 40 files of props, which changes how several screens give them their meaning. The owner.
- Batch 9: whether the desktop's relative imports are needed by its build, against decision records 0004 and 0018. The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html`
- `documentation/verification/2026-12-11-view-memory.md`, `documentation/verification/2026-12-11-window-composition.md`, `documentation/verification/2026-12-10-waiting-and-folders.md`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-1006 to CHG-1012), `documentation/work-in-progress.md`
- https://github.com/Dyrits/OUTLORE/pull/42
