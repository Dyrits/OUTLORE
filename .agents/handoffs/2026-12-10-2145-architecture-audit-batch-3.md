# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: `2026-12-10-1728-architecture-audit-next-batches.md`
Workspace: Dyrits/OUTLORE, local branch `worktree/arch-b3` (worktree `.worktrees/arch-b3`), stacked on `claude/project-thread-gsthbm`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batch 1 (CHG-1000) is merged. Verified: `gh pr view`.
- Batch 2 (CHG-1003 to CHG-1005) is pull request 40 against `main`, open on 2026-12-10 and mergeable. Verified: `gh pr view 40`.
- Batch 3 (candidate 3, CHG-1006) is committed on `worktree/arch-b3` on top of batch 2's tip `babb897f`: "Give provider accounts one module and no process-wide key state (CHG-1006)" (`2c652786`), "Settle the batch 3 reviews (CHG-1006)" (`c801bbc6`), then the records. Not pushed. Verified: `git log`.
- Proof: `documentation/verification/2026-12-10-provider-account.md`, proven by tests; the live app, real harnesses and a real key store were not run. `bun run test` 5,366 passed, 28 skipped; type check clean; Biome 6 warnings and 1 info (verified: run).
- Reviews resolved. Left as they were: usage rows and the Companion context line name a removed account their own way, and key state is read in `accounts.ts`, `companionRefusals.ts` and `planLimits.ts`.

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates, and on 2026-12-10, once batch 2 was ready, said "Go with the next batches."
- A removed account is called "Removed account" everywhere the module names it, a Companion's name included: the audit asked for one rule.
- Batches left, in order: 4 owner-waiting reads and the `work`/`connectors` folder ring (10, 11) · 5 window composition and geometry (5, 6) · 6 view memory and navigation (7, 13) · 7 where the app runs, terminal and host connection (9, 14) · 8 Companion chain and write seam (8, 12) · 9 desktop bridge (15). The audit's smaller items go with the batch that touches their files.
- The owner does not want CodeRabbit reviews watched, because Gemini handles review feedback (reported by the project's coordinator on 2026-12-10).

## Next

1. Once pull request 40 is merged: rebase `worktree/arch-b3` onto `main`, rerun the checks, push it to `claude/project-thread-gsthbm` and open its pull request. Until then it stays off that branch, or it joins pull request 40.
2. Build batch 4 on top of batch 3.

## Open questions

- Whether each batch may get its own remote branch, so pull requests can stack without waiting. The owner (asked on 2026-12-10).
- Batch 6: which errand-memory rule is intended (the wide shell keeps the last errand, the narrow one deletes it). The owner.
- Batch 9: whether the desktop's relative imports are needed by its build, against decision records 0004 and 0018. The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html`
- `documentation/verification/2026-12-10-provider-account.md`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-1006), `documentation/work-in-progress.md`
- https://github.com/Dyrits/OUTLORE/pull/40
