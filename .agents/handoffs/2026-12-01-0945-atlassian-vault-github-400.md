# Handoff: Atlassian Vault limit and GitHub 400 token refusal

Supersedes: none
Workspace: OUTLORE, branch `fix/connectors` (rebased onto `origin/main` `a2c3745f`)

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Fix the two remaining connector failures not yet on `main`: raise the Vault secret limit so Atlassian's OAuth session fits, and classify GitHub's HTTP 400 `WWW-Authenticate: Bearer` token-format refusal as `Disconnected` so the Charter card marks GitHub Needs connecting with its refusal reason. Done when the pull request is merged and the owner has confirmed live Atlassian sign-in and a clean GitHub token listing.

## State

- Rebased `fix/connectors` onto `origin/main` (`a2c3745f`, which already ships `0.2.14-Pre-Alpha` and PR #8's self-hosted GitLab `CHG-0800` and failed-listing surfacing `CHG-0798`/`CHG-0817`), skipping the duplicate self-hosted GitLab commit (`9399073d`). Backup ref kept at `refs/rebase-backup/fix/connectors` (`3f1d95d1`). (verified: `git log --oneline origin/main..HEAD`)
- `2a4f5176` (`Let the Vault store an OAuth session of up to 65,536 characters`, `CHG-0821` in `documentation/changelog/0.2.15-Pre-Alpha.md`): raised `longestSecret` in `packages/service/src/vault/vault.ts` from `8192` to `65_536` and added a 10,000-char OAuth session test in `packages/service/test/vault/vault.test.ts`. (verified: `vault.test.ts` passed; Biome clean)
- `e80a7673` (`Mark GitHub Needs connecting on its 400 token refusal and warn when a listing fails`, `CHG-0822` in `documentation/changelog/0.2.15-Pre-Alpha.md`): `failureClassOf` in `packages/service/src/connectors/backends/httpMcpTransport.ts` now classes HTTP `400` with a `WWW-Authenticate: Bearer` challenge as `Disconnected`; added `packages/service/test/connectors/githubListing.test.ts` and `documentation/verification/2026-12-01-github-listing.md`. (verified: `githubListing.test.ts` 4/4 passed; `listingFailure.test.ts` 4/4 passed; Biome clean)
- `c0f6fd77` (`Align GitHub listing test and proof with CHG-0798 and CHG-0799 on main`): aligned `githubListing.test.ts`, the proof note, and `documentation/work-in-progress.md` with `origin/main`'s `shouldUseSession: true` (`CHG-0799`) and `Failed` listing surfacing (`CHG-0798`/`CHG-0817`). (verified: pre-commit hook passed Biome, all 7 workspace typechecks, and `githubListing.test.ts` 4/4)
- Live Atlassian browser sign-in and live GitHub token listing have not been run (need the owner's browser and stored token).

## Decisions

- Kept `origin/main`'s `CHG-0800` self-hosted GitLab implementation and skipped the duplicate errand commit (`9399073d`), because `CHG-0800` is already merged, reviewed, and enforces host-only server address selection (unlike the errand's `SetConnectorInstance` default).
- Kept `origin/main`'s `CHG-0798`/`CHG-0817` failed-listing surfacing and `CHG-0799` `shouldUseSession: true` on `githubEntry`.
- Placed new changelog entries in `documentation/changelog/0.2.15-Pre-Alpha.md` as `CHG-0821` and `CHG-0822` because `0.2.14-Pre-Alpha` is already tagged (`4602f29f`, through `CHG-0820`).

## Next

1. Review and merge the pull request for `fix/connectors` into `main`.
2. Rebuild or restart the app, press "Sign in in browser" on Atlassian, and start a new thread to confirm Atlassian tools load.
3. Open Connectors in the Charter for GitHub; if it flips to Needs connecting, re-enter a clean personal access token (`ghp_...` or `github_pat_...`, without a `Bearer ` prefix or stray characters).
4. Add a Composio API key in connector settings if Composio is still wanted (no code fault).

## Open questions

- Whether the owner's real Atlassian OAuth session fits under 65,536 characters (answered by a live browser sign-in).
- Whether the owner's stored GitHub token is malformed (answered once GitHub runs its next listing with `CHG-0822`).

## Sources

- `documentation/changelog/0.2.15-Pre-Alpha.md` (`CHG-0821`, `CHG-0822`)
- `documentation/verification/2026-12-01-github-listing.md`
- `packages/service/src/vault/vault.ts` and `packages/service/test/vault/vault.test.ts`
- `packages/service/src/connectors/backends/httpMcpTransport.ts` and `packages/service/test/connectors/githubListing.test.ts`
- `documentation/capabilities/connectors/blueprint.md` and `documentation/work-in-progress.md`
- Commits `2a4f5176`, `e80a7673`, `c0f6fd77` on `fix/connectors`; backup ref `refs/rebase-backup/fix/connectors` (`3f1d95d1`)
