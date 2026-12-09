# Handoff: Realm interface revision — batches 4 and 5 built, the Crest artwork missing

Supersedes: `2026-12-07-2130-realm-crests-wrapped-up.md`
Workspace: Outlore, branch `worktree/realm-dots` in `.worktrees/realm-dots`, pushed to `origin/claude/project-thread-6cu04u`; base `iterate/realm-columns`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Finish batches 4 (themes and Crests) and 5 (attention from other paired computers) of the Realm interface revision in 0.3.1-Experimental. Done means the owner's 500 Crests are in the app, the owner has seen it live on desktop, phone and two computers, and the work is on `main`.

## State

- **Built** (verified by `git log`): tasks 44, 46 (code only) and 48 to 57, from starting revision `14a3c479` (batches 1 to 3 and `main` merged, approval CHG-0986). Last work commit `6ca9d2b9`, "Prove batches 4 and 5 and record where the work stands".
- **Checks** (verified by running at `b2b0dd68`, and rerun by a fresh agent): typecheck passes in 7 workspaces; Biome reports no errors; `bun run test` 629 files and 5,281 tests passed, 28 tests skipped; web and Android bundles export.
- **Proof** (verified): `documentation/verification/2026-12-08-themes-and-crests.md`. Overall not proven: C12 (the real Crests) and C13 (running apps) unproven; looks are awaiting the owner.
- **Review** (verified): standards 24 findings and specifications 5, fixed or dismissed; both reviewers rechecked. Open: SPC-04 and SPC-05 (dots on the narrow header's and the phone's Crests), REG-01 (a same-release host that drops a watch link before answering is briefly sent a normal connection's replies by the release check), one extra Realm view at the opening of a watch link.
- **Artwork** (verified): `apps/app/src/crest/art/` holds empty generated modules. The set was not found at `~/Downloads/gild-500-crests` or elsewhere on the owner's Mac.
- **Not done**: any live run, second computer, Android device, `bun run package`; the 30-minute link measurement was not repeated after the review.

## Decisions

- The Crests are not committed or pushed until the owner types that they may be published; it cannot be undone (CHG-0986).
- Nothing from CodeRabbit's review is fixed until the owner asks (owner, 2026-12-08).
- The base is `iterate/realm-columns`: batches 2 and 3 and tasks 45 and 47 are not on `main`.
- A watch link declares itself as it opens: the resume hello's `isWatching`, or `/watch` on this computer's service (CHG-0989).

## Next

1. Ask the owner for the Crest folder and the go-ahead to publish. Then `bun apps/app/scripts/importCrests.ts <folder> apps/app/src/crest/art`, `bun run test apps/app/test/crest`, `bun run typecheck`, and check that number 6 is in the set. If the script refuses a file, that is the owner's decision.
2. Review feedback on the pull request, once the owner asks.
3. The owner's live checks, listed in the proof.
4. Bring `iterate/realm-columns` to `main`.

## Open questions

- Dots on the narrow header's and the phone's Crests (owner).
- Keep or drop Deep Night, Tide and Parchment (owner).
- Icon colors per theme on the desktop: in the blueprint, not in the specification, not built (owner).
- Whether Cloudflare closes a WebSocket silent for 120 s, and what a watch link costs there (a deployed relay).
- Tasks 58 and 59 are still Proposed (owner).

## Sources

- `documentation/capabilities/realm-workspaces/` (`specifications.md`, `blueprint.md`, `tasks/44` to `59`), decision records 0034 and 0035
- `documentation/changelog/0.3.1-Experimental.md` (CHG-0986 to CHG-0989)
- `documentation/verification/2026-12-08-themes-and-crests.md`, `2026-12-08-host-dots.md`, `2026-12-08-theme-gallery.md`, `2026-12-08-added-themes.md`
- `documentation/work-in-progress.md`
