# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: `2026-12-10-2300-architecture-audit-batch-4.md`
Workspace: Dyrits/OUTLORE, local branches `worktree/arch-b4` and `worktree/arch-b5` (worktrees `.worktrees/arch-b4`, `.worktrees/arch-b5`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batches 1 and 2 are merged. Batch 3 (candidate 3, CHG-1006) is pull request 41 against `main`, open on 2026-12-11 with its review findings fixed and pushed to `claude/project-thread-gsthbm` at `a1b5ad0a` (verified: `git push`, `gh pr view`). The last comment thread was left unresolved.
- Batch 4 (candidates 10 and 11, CHG-1007 and CHG-1008) is committed on `worktree/arch-b4`, rebased onto `a1b5ad0a`. Not pushed. Proof rerun after the rebase: `documentation/verification/2026-12-10-waiting-and-folders.md`, proven by tests (verified: run).
- Batch 5 (candidates 5 and 6, CHG-1009 and CHG-1010) is committed on `worktree/arch-b5` on top of batch 4. Not pushed. Proof: `documentation/verification/2026-12-11-window-composition.md`, proven by tests; `bun run test` 5,406 passed, 28 skipped; type check clean; Biome 6 warnings and 1 info (verified: run).
- The live app was not run for any of batches 3 to 5.
- Candidates 5 and 6 are met in part: the proof's "Not proven" section says what is still said in two places.

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates, and on 2026-12-10 said "Go with the next batches."
- One open pull request at a time on `claude/project-thread-gsthbm`: a batch is pushed once the one before it is merged.
- Batch 4 kept what the Inbox and the Channels each list, even where they differ.
- The batch 5 screen tests replace modules, which the conventions rule out for repository tests, so they are kept with its proof and not run by `bun run test`.
- Batches left, in order: 6 view memory and navigation (7, 13) · 7 where the app runs, terminal and host connection (9, 14) · 8 Companion chain and write seam (8, 12) · 9 desktop bridge (15). The audit's smaller items go with the batch that touches their files.
- The owner does not want CodeRabbit reviews watched, because Gemini handles review feedback (reported by the project's coordinator on 2026-12-10).
- GitHub's check runs on Linux: run `bun run test` on macOS before trusting a change to folder paths.

## Next

1. Once pull request 41 is merged: rebase `worktree/arch-b4` onto `main`, check it, push it to `claude/project-thread-gsthbm` and open its pull request.
2. Once that one is merged: the same for `worktree/arch-b5`.
3. Build batch 6, after the owner chooses the errand-memory rule.

## Open questions

- Whether the Inbox and the Channels should list the same things (they differ on a missing folder, a Companion's question, and a question left on a quest marked done). The owner.
- Whether each batch may get its own remote branch, so pull requests can stack without waiting. The owner (asked on 2026-12-10).
- Batch 6: which errand-memory rule is intended (the wide shell keeps the last errand, the narrow one deletes it). The owner.
- Batch 9: whether the desktop's relative imports are needed by its build, against decision records 0004 and 0018. The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html`
- `documentation/verification/2026-12-10-waiting-and-folders.md`, `documentation/verification/2026-12-11-window-composition.md`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-1006 to CHG-1010), `documentation/work-in-progress.md`
- https://github.com/Dyrits/OUTLORE/pull/41
