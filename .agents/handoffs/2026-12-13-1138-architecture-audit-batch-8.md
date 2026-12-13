# Handoff: addressing the 2026-12-09 architecture audit

Supersedes: `2026-12-13-1110-architecture-audit-batch-8.md`
Workspace: Dyrits/OUTLORE, branch `worktree/arch-b7` (pushed to `origin/claude/project-thread-gsthbm`) under `.worktrees/arch-b7`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Address all 15 candidates of the whole-codebase architecture audit, in nine batches with one pull request each. Done when each candidate is delivered or the owner has declined it.

## State

- Batches 1 to 6 are merged into `main` (pull requests 38, 40, 41, 42, 43, 44). Verified: `gh pr list` and `git rev-parse origin/main` (`47c47fbb`).
- Pull request 37 (task 58, Companion editors require cycle) is already merged into `main` (2026-12-09). Verified: `gh pr list`.
- Batch 7 (candidates 9 and 14, CHG-1013 and CHG-1014, plus PR #44's two CodeRabbit comments) is committed on `worktree/arch-b7` in "Harden batch 7 sessions, add hook and fence tests, and reproduce proof (CHG-1013, CHG-1014)" (`6729dedb`) on top of `ef10e9e6`, ready to push to `origin/claude/project-thread-gsthbm` and open as its pull request against `main`. Verified: `git log` and pre-commit hook (Biome, 7-workspace typecheck, 62 affected test files / 374 tests passed).
- Reviews: fresh independent Standards and Specifications reviews ran against `47c47fbb..13fd3640`. All 18 Standards findings (`STD-01`–`STD-18`), 3 post-refactor test-hygiene findings (`REG-01`–`REG-03`), and 3 actionable Specifications findings (`SPEC-01`–`SPEC-03`) are resolved and verified with no regressions. Open items recorded in the proof: `SPEC-04` (Candidate 9 met in part), `SPEC-05` (Candidate 14 met in part), and `SPEC-06` (live desktop, browser, and Android APK checks require human judgment). Verified: reviewer verification reports and post-fix checks.
- Proof: `documentation/verification/2026-12-13-screen-and-sessions.md`, overall verdict **proven by tests** (19/19 claims proven, live app not run on any screen). Both the initial throwaway-worktree run and an independent fresh-context subagent reproduction exited 0 with identical results: 0 type errors, Biome baseline (6 warnings, 1 info), 664 test files passed / 4 skipped (5,457 tests passed / 28 skipped), 0 `foundation/` → `phone/` imports, and all 19 mutations caught. Verified: run and independently reproduced.
- The live app was not run for batches 3 to 7.
- Met in part, as their records say: candidates 5, 6, 7, 9 (`isMobileApp` import-time evaluation for 5 callers + ~25+ inline platform checks remain), 13 (callbacks still passed down through 40 files), and 14 (`useHostConnection`'s remaining orchestration and tests for `hostTransports.ts`, `useNewOutpostForm`, and `useAttachments` remain).
- Batches 8 (candidates 8 and 12) and 9 (candidate 15) are not started.

## Decisions

- The owner asked on 2026-12-09 for all 15 candidates, and on 2026-12-13 asked to finish Batch 7, then take each remaining batch one pull request at a time, requesting a CodeRabbit review (`@coderabbitai review`) and making no fixes after the review unless asked, stopping after each pull request.
- One open pull request at a time on `claude/project-thread-gsthbm`: a batch is pushed once the one before it is merged, rebased onto `main` first. Never merge a pull request.
- The owner chose on 2026-12-11 that both windows open a quest on the quest itself, not on its last errand.
- A pull request's proof record names no local branch: its worktree command uses `HEAD`, and its script stops when typecheck, lint, or the unbroken test run fails, when a suite fails to load, on unhandled errors, and when a breakage fails no test.
- GitHub's check runs on Linux: run `bun run test` on macOS before trusting a change to folder paths.
- Request a CodeRabbit review with `@coderabbitai review` on each audit pull request; do not watch for its answer or apply fixes unless asked.
- The audit's smaller items go with the batch that touches their files.

## Next

1. Wait for the owner to review/merge Batch 7's pull request (and decide whether to act on any CodeRabbit comments).
2. Start Batch 8 in a fresh worktree `.worktrees/arch-b8` off updated `main`: Companion chain module and owner-action write seam (candidates 8 and 12). Read `apps/app/AGENTS.md` and `documentation/conventions.md` first.
3. After Batch 8 is merged, start Batch 9 in `.worktrees/arch-b9`: desktop bridge relative imports (candidate 15), confirming ADR 0004 and ADR 0018 with the owner first.

## Open questions

- Whether the Inbox and the Channels should list the same things (they differ on a missing folder, a Companion's question, and a question left on a quest marked done). The owner.
- Whether to finish candidate 13 by passing the open-a-quest and open-an-errand callbacks through a shared context. The owner.
- Batch 9: whether the desktop's relative imports are needed by its build, against decision records 0004 and 0018. The owner.

## Sources

- `documentation/architecture-audit/architecture-audit-2026-12-09-1619.html`
- `documentation/verification/2026-12-13-screen-and-sessions.md`
- `documentation/changelog/0.3.1-Experimental.md` (CHG-1006 to CHG-1014), `documentation/work-in-progress.md`
