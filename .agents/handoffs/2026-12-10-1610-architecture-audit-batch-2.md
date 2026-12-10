# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: `2026-12-10-0044-architecture-audit-batches.md`
Workspace: Dyrits/OUTLORE, branch `claude/project-thread-gsthbm` (worktree `.worktrees/arch-cycles`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batch 1 (CHG-1000) is merged: pull requests 36 and 38 merged on 2026-12-10. Verified: `gh pr view`.
- Batch 2 (candidates 4 and 2, CHG-1002 to CHG-1004) is committed on top of `main` at `36cb8e17`: "Wake a thread for a message by recording it (CHG-1002)" (`ec4342b8`), "Record a new quest or errand in one pass (CHG-1003)" (`354b4b65`), "Combine nested follow-ups in one place (CHG-1004)" (`3e304c09`), "Settle the batch 2 reviews and prove it (CHG-1002 to CHG-1004)" (`7318c78c`). Verified: `git log`.
- Not pushed and no pull request; the owner is asked first. Verified: nothing was pushed for batch 2.
- Review: every Standards finding resolved or dismissed with a reason (the wake set stays a plain `Set`, as `PendingBackgroundAbandonment` is). Candidate 4 is not met to the letter: quests, errands and a Companion's hidden quest keep separate inserts, and an errand's anchor is written after its row inside `work/errandRecording.ts`.
- Proof: `documentation/verification/2026-12-10-thread-opening.md`, proven by tests, rerun by a fresh agent with matching figures; the live app and real harnesses were not run. `bun run test` 5,364 passed, 28 skipped; typecheck clean; Biome 6 warnings and 1 info (verified: run).
- Pull request 39 (quest answers, open on 2026-12-10) conflicts with batch 2 only in `documentation/changelog/0.3.1-Experimental.md` and `documentation/work-in-progress.md`; its service change type-checks on batch 2 and its test file passes (verified: applied, run, undone). Whichever merges second resolves the two records.

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates ("Can we address them all?").
- Batches, in order: 3 provider account (candidate 3) · 4 owner-waiting reads and the `work`/`connectors` folder ring (10, 11) · 5 window composition and geometry (5, 6) · 6 view memory and navigation (7, 13) · 7 where the app runs, terminal and host connection (9, 14) · 8 Companion chain and write seam (8, 12) · 9 desktop bridge (15). The audit's smaller items go with the batch that touches their files.
- The owner is asked before every push.

## Next

1. Ask the owner to push batch 2 and open its pull request against `main`.
2. Build batch 3 from the merged `main`.

## Open questions

- Batch 6: which errand-memory rule is intended (the wide shell keeps the last errand, the narrow one deletes it). The owner.
- Batch 9: whether the desktop's relative imports are needed by its build, against decision records 0004 and 0018. The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html`
- `documentation/verification/2026-12-10-thread-opening.md`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-1002 to CHG-1004), `documentation/work-in-progress.md`
- https://github.com/Dyrits/OUTLORE/pull/38 and https://github.com/Dyrits/OUTLORE/pull/39
