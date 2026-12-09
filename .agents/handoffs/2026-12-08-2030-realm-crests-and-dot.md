# Handoff: Realm interface revision — the Crests are in, the dot reaches the phone

Supersedes: `2026-12-08-2000-realm-batches-4-and-5.md`
Workspace: Outlore, branch `worktree/realm-dots` in `.worktrees/realm-dots`, pushed to `origin/claude/project-thread-6cu04u`; pull request https://github.com/Dyrits/OUTLORE/pull/34 against `iterate/realm-columns`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Finish batches 4 (themes and Crests) and 5 (attention from other paired computers) of the Realm interface revision in 0.3.1-Experimental. Done means the owner has seen it live on desktop, phone and two computers, and the work is on `main`.

## State

- **Built** (verified by `git log`): batches 4 and 5 up to `4189d6b2`, then `c9af10db` (the dot on the phone and the narrow header) and `f5cfee55` (the 500 Crests in `apps/app/src/crest/art/`).
- **Checks** (verified by running at `f5cfee55`): typecheck passes in 7 workspaces; Biome reports no errors; `bun run test` 631 files and 5,284 tests passed, 28 tests skipped; web and Android bundles export.
- **Proofs** (verified): `documentation/verification/2026-12-08-themes-and-crests.md` and `2026-12-08-dot-and-crests.md`. Both overall not proven: no running app.
- **Review**: the two-axis review of batches 4 and 5 ran before `c9af10db`; the two later commits had none. CodeRabbit was asked to review the pull request; nothing from it is fixed.
- **Not done**: any live run, second computer, Android device, `bun run package`.

## Decisions

- The Crests are the owner's own and are published (CHG-0954, CHG-0990).
- All three added themes stay; themes and Crests are sorted after the next release, from use (CHG-0990).
- The phone holds no watch link, so its dots cover the connected computer's Realms only (CHG-0990).
- Nothing from CodeRabbit's review is fixed until the owner asks (owner, 2026-12-08).
- The base is `iterate/realm-columns`: batches 2 and 3 and tasks 45 and 47 are not on `main`.

## Next

1. Review feedback on the pull request, once the owner asks.
2. The owner's live checks, listed in both proofs.
3. Bring `iterate/realm-columns` to `main`.

## Open questions

- Icon colors per theme on the desktop: in the blueprint, not in the specification, not built (owner).
- Whether Cloudflare closes a WebSocket silent for 120 s, and what a watch link costs there (a deployed relay).
- Tasks 58 and 59 are still Proposed (owner).

## Sources

- `documentation/capabilities/realm-workspaces/` (`specifications.md`, `blueprint.md`, `tasks/`), decision records 0034 and 0035
- `documentation/changelog/0.3.1-Experimental.md` (CHG-0986 to CHG-0992)
- `documentation/verification/2026-12-08-themes-and-crests.md`, `2026-12-08-dot-and-crests.md`
- `documentation/work-in-progress.md`
