# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: none
Workspace: Dyrits/OUTLORE, branch `claude/project-thread-gsthbm` (worktree `.worktrees/arch-cycles`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batch 1 (candidate 1, no runtime import cycle in the service, CHG-1000) is committed: "Leave no import cycle in the service (CHG-1000)" (`ba474378`) and "Tighten the cycle check and prove batch 1 (CHG-1000)" (`45e361a0`), after the audit report `e5108454`. Verified: `git log`.
- Not pushed and no pull request; the owner is asked first. Verified: nothing was pushed in this session.
- The branch is stacked on `claude/review-fixes-1796828244` (`327ca7ed`, pull request 36, open on 2026-12-10). Verified: `gh pr view 36`.
- Review: every Standards and Specifications finding resolved, except a one-line growth of `work/tree.ts` and `work/handover.ts`, past the size limit already, accepted until batch 2.
- Proof: `documentation/verification/2026-12-09-no-import-cycle.md`, proven by tests; the live app was not run. `bun run test` 5,342 passed, 28 skipped (verified: run). A fresh worktree fails `app` typecheck until `apps/app/node_modules/@types/node` exists; this worktree has a hand-made link to it (verified: run).

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates ("Can we address them all?").
- Batches, in order: 2 thread opening and wakes (candidates 4, 2) · 3 provider account (3) · 4 owner-waiting reads and the `work`/`connectors` folder ring (10, 11) · 5 window composition and geometry (5, 6) · 6 view memory and navigation (7, 13) · 7 where the app runs, terminal and host connection (9, 14) · 8 Companion chain and write seam (8, 12) · 9 desktop bridge (15). The audit's smaller items go with the batch that touches their files.
- The owner is asked before every push.
- Batch 8 waits for pull request 37, which already reworks the Companion editors.

## Next

1. Ask the owner to push batch 1 and open its pull request (against `claude/review-fixes-1796828244` while 36 is open, else `main`).
2. Build batch 2.

## Open questions

- Batch 6: which errand-memory rule is intended (the wide shell keeps the last errand, the narrow one deletes it). The owner.
- Batch 9: whether the desktop's relative imports are needed by its build, against decision records 0004 and 0018. The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html`
- `documentation/verification/2026-12-09-no-import-cycle.md`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-1000), `documentation/work-in-progress.md`
- https://github.com/Dyrits/OUTLORE/pull/36 and https://github.com/Dyrits/OUTLORE/pull/37
