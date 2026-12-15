# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: `2026-12-13-1035-architecture-audit-batch-7.md`
Workspace: Dyrits/OUTLORE, `main`; a batch is built on its own `worktree/arch-bN` branch under `.worktrees/`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batches 1 to 6 are merged into `main` (pull requests 38, 40, 41, 42, 43, 44). Verified: `git rev-parse --short origin/main` is `47c47fbb` on 2026-12-13.
- Batch 7 (candidates 9 and 14, CHG-1013 and CHG-1014) is in review as pull request 45 (`claude/project-thread-gsthbm` against `main`). Verified: `gh pr view 45` reports `OPEN` on 2026-12-13.
- Batch 8 (candidates 8 and 12, CHG-1015 and CHG-1016) is committed on `worktree/arch-b8` (`45f7a891`, "Share Companion preset rules, dissolve RunnerPickers, and unify owner-action writes (CHG-1015, CHG-1016)"), based on `origin/main` (`47c47fbb`), and pushed to `origin/worktree/arch-b8` for its own pull request against `main` with a CodeRabbit review requested.
  - Review: two fresh agents independently reviewed against repository standards (`STD-01`–`STD-14`) and specifications (`SPEC-01`–`SPEC-07`), and both re-verified all refactors with zero remaining defects or regressions.
  - Proof: `documentation/verification/2026-12-13-companion-chain-and-writes.md`, proven by tests (verified: run and independently reproduced by a fresh subagent; 662 test files passed, 4 skipped; 5,443 tests passed, 28 skipped; 15/15 mutations detected; 0 TS errors; 6 Biome warnings, 1 info).
  - Scope honesty: Candidate 8 is met in part (`CompanionPicker` and `CompanionBody` stay separate editor components), and Candidate 12 is met in part (`createOwnerAction`/`useOwnerAction` replace `acting.ts` across six write callers while other screen-local form writes elsewhere in `apps/app` keep their existing handlers for now).
- The live app was not run for batches 3 to 8.
- Batch 9 (candidate 15: desktop bridge relative imports) is the only remaining batch and has not started.

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates, and on 2026-12-13 asked to take each remaining batch in sequence: build it, run the `wrap-up` skill, open a PR, request `@coderabbitai review`, make no fixes after the review unless asked, and stop after each PR. Never merge a pull request.
- Batch 7 (PR #45 on `claude/project-thread-gsthbm`) remained open while Batch 8 was built; Batch 8 uses `origin/worktree/arch-b8` against `main` so both PRs stay independent. When merging PR #45 and PR #46 sequentially, expect minor doc merge updates in `AGENTS.md`, `documentation/changelog/0.4.0-Experimental.md`, and `documentation/work-in-progress.md`.
- Every commit message ends with a standalone attribution line (`<Provider> - <Model>`).
- A pull request's proof record names no local branch: its worktree command uses `HEAD`, and its script runs `bun run typecheck`, `bunx biome check .`, and `bun run test`, failing on any broken check, suite load failure, unhandled error, or unnoticed mutation.
- Do not watch or poll for CodeRabbit's reply after requesting `@coderabbitai review`.

## Next

1. Batch 9 (candidate 15: desktop bridge relative imports): before changing `apps/desktop`, check `documentation/architecture-decision-record/` for ADR 0004 and ADR 0018 and confirm with the owner whether the desktop's relative imports are required by its build or should be changed.
2. Once confirmed (and after checking whether PR #45 and PR #46 have merged so Batch 9 starts from the newest `origin/main`), implement Batch 9 in `.worktrees/arch-b9`, run `wrap-up`, open its PR against `main`, request `@coderabbitai review`, and stop.

## Open questions

- Batch 9: whether the desktop bridge's relative imports are needed by its build, against decision records 0004 and 0018. The owner.
- Whether the Inbox and the Channels should list the same things (from earlier batches). The owner.
- Whether to finish candidate 13 by passing `onOpenMission`/`onOpenThread` through a shared context, or to migrate remaining screen-local form writes to `useOwnerAction` (candidate 12). The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html`
- `documentation/verification/2026-12-13-companion-chain-and-writes.md`
- `documentation/changelog/0.4.0-Experimental.md` (CHG-1006 to CHG-1012, CHG-1015, CHG-1016), `documentation/work-in-progress.md`
- `documentation/architecture-decision-record/` (ADR 0004, ADR 0018)
