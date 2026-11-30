# Handoff: connector gaps, API key account fixes and their review round

Supersedes: none
Workspace: OUTLORE repository, branch `feat/connector-gaps-api-key-fixes` (worktree `.worktrees/connector-gaps-api-key-fixes`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Ship CHG-0797 to CHG-0814 as one pull request: the connector fixes (failed listing, GitHub session, self-hosted GitLab), the seven API key account Specifications fixes, the phone icon tabs, and the review round that followed. Done means the pull request is merged and the owner has done the phone and live checks.

## State

- Branch `feat/connector-gaps-api-key-fixes` holds the three review-fix branches and `origin/main` (`bd0798ab`) merged without conflict, plus one wrap-up commit with the proof, the changelog entries CHG-0813 and CHG-0814, the work-in-progress entry and this handoff. Verified by `git log` at the time of writing.
- Verified on the integrated tip: `bunx biome check .` exit 0 (4 warnings in `documentation/architecture-audit/*.html`), `bun run typecheck` exit 0, `CI=1 bun run test packages/contracts packages/service apps/app` 409 files and 3,496 tests passed. Proof: `documentation/verification/2026-11-30-review-round-connectors-keys-tabs.md`.
- Review: 16 Standards and 8 Specifications findings, all applied, none dismissed, none open except SPC-07 and a wording question (owner's call, below). Not independently re-reviewed after the fixes: the reviewers were not asked to confirm resolution; the proof's regression run is the check.
- Not verified: the phone look of the tab bar, a live GitLab at `gitlab.hipay.org`, GitHub listing its tools, a real key account turn.
- Local `main` in the shared checkout still holds the earlier merge `9e2640bf` and has diverged from `origin/main`; it was left untouched (another session works on `fix/retry-failed-wake` in that checkout). Assumed: nothing there needs this branch.

## Decisions

- The wrap-up integrated by merging `origin/main` into the branch, not by rebasing, because the range holds merge commits.
- CHG numbers 0801 to 0804 were reserved and are unused; CHG-0812 belongs to the `fix/retry-failed-wake` session.
- STD-3 (one line added to the `stand-in-claude.mjs` fixture, already past the size limit) was dismissed as existing debt.
- The key digest in the pool's restart key was replaced by a per-folder version bumped by `replaceAccountKey` only, not by `loadAccountKeys` (it would restart a process at each first read); see CHG-0813 and ADR 0029.

## Next

1. Push the branch and open the pull request (needs the owner's approval each).
2. The owner looks at the phone icon tabs, reinstalls GitLab with `https://gitlab.hipay.org`, checks GitHub lists its tools, and adds a real key account and sends a turn.
3. Build the owner's choices below once made.
4. Then the backlog: Companions fluidity (CHG-0796), the run-command live check, mobile parity.

## Open questions

- SPC-07: should the errand starter's tabs (`apps/app/src/shell/errandStarter.tsx`) use the icon bar on a phone? Owner.
- A key account that reads signed out shows "sign in from the Workshop's Accounts" (`apps/app/src/editors/companionBody.tsx:104`); should it say to replace the key or unlock the Vault? Owner.
- Whether GitHub's HTTP 400 on the sessionless listing is really fixed by the session change: only a live token answers.

## Sources

- `documentation/changelog/0.2.14-Pre-Alpha.md` (CHG-0797 to CHG-0814)
- `documentation/verification/2026-11-30-review-round-connectors-keys-tabs.md`, `2026-11-30-connector-gaps.md`, `2026-11-30-api-key-account-specification-fixes.md`, `2026-11-30-phone-icon-tabs.md`
- `documentation/capabilities/connectors/specifications.md`, `documentation/capabilities/provider-accounts/specifications.md`, ADR 0029
- `documentation/work-in-progress.md` (first entry)
