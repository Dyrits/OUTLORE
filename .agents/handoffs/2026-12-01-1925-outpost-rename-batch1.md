# Handoff: Realm workspaces Batch 1 (rename `realm` to `Outpost`)

Supersedes: `2026-12-01-1655-realm-workspaces-design.md`
Workspace: `Dyrits/OUTLORE` on branch `worktree/realms-redesign` in `.worktrees/realms-redesign`

To resume: read this whole file first. Treat every claim in State not marked verified as unverified, and check it against the Sources. Read the superseded handoff only when something here cannot be resolved from this file and its Sources. Confirm what was in flight and what you will do next with the user before starting. Never edit this file: a later state goes into a new handoff.

## Goal

Deliver the `0.3.0-Alpha` Realm workspaces redesign (`CHG-0863` to `CHG-0868`, `Realm > Outpost > Quest > Errand`, Crests, reactive themes, Quick open, and 4×2 split panes) in the five batches of `documentation/capabilities/realm-workspaces/blueprint.md`, leaving typecheck and tests green after each batch.

## State

- **Batch 1 committed (verified)**: `8c4e0619` ("Rename realm to Outpost and add persisted-literal migration 0084 (Batch 1)") on `worktree/realms-redesign`, ahead of `origin/main` (`8a53245a`) by 1 commit, working tree clean (`git status --short` empty).
- **Mechanical rename (verified)**: renamed 314 files and all `*realm*` filenames/folders across `packages/` and `apps/` to `*outpost*`, keeping `workspaces` table, `workspaceId`, historical migrations, vendored `packages/service/vendor/mcp-icloud.cjs`, and RFC HTTP `WWW-Authenticate` `realm="..."` test fixtures intact. `git grep -ni "realm"` excluding those paths returns 0 matches vs 2,658 on `8a53245a`.
- **Migration `0084_rename_realm_to_outpost` (verified)**: added in `packages/service/src/core/latestStoreMigrations.ts` and tested in `packages/service/test/core/latestStoreMigrations.test.ts` (rewrites `connector_choices.kind`, replaces `connector_choices_realm` with `connector_choices_outpost`, renames `realm_archived_quests` to `outpost_archived_quests` and `realm_path` to `outpost_path`, rewrites stored `#realm:<id>` tokens to `#outpost:<id>`, and migrates `settings` `$.backgroundCheckIns.realmIds` to `$.backgroundCheckIns.outpostIds`).
- **Reviews (verified)**: independent Standards (`STD-01`–`STD-08` resolved; `STD-07` minor line-wrap growth on pre-existing >256-line files deferred to Batches 3–4) and Specifications (`SPEC-01`–`SPEC-03` resolved) reviews both signed off with zero open findings.
- **Verification proof (verified)**: `documentation/verification/2026-12-01-outpost-rename-batch1.md` — C1, C2, and C3 all proven; pre-commit hook ran Biome (318 staged files clean), 7-workspace `bun run typecheck` (exit 0), and 369 related vitest files (all passed).
- **Batches 2–5**: not yet started (Batch 2 is next).

## Decisions

- Keep `workspaces` table name, `workspaceId`, and the term Workspace (a folder) unchanged while renaming domain `realm` to `outpost` first (ADR 0030).
- Preserve historical `*StoreMigrations.ts` and `store.test.ts` unchanged; put new migration tests from `0084` onward in `packages/service/test/core/latestStoreMigrations.test.ts` to respect the 256-line file limit.
- Match French `"avant-poste"` in `ownerRequestWords.ts` via `"poste"` because `wordsOf` splits on `-`.
- Settle the remaining three blueprint Open items (Outposts "recent" order, Crest pill overflow, phone side menu Crest layout) just in time at Batch 4; `listOpenQuestions` already joins `threads`, so it carries errand questions for Batch 2's `ReadRealmActivity`.

## Next

1. Push `worktree/realms-redesign` to `origin` and open a draft/working pull request against `main` for Batch 1 (or the `0.3.0-Alpha` series).
2. Implement **Batch 2** (Realm record, migration `0085_realms` with default **Iskios** Realm, `workspaces.realm_id`, `missions.realm_id`, `pinned_at`, Realm scopes for Lore/Connectors/Companion, `questPlacement.ts`, `realmActivity.ts`, and Chronicle `realmId` filter), leaving typecheck and tests green.
3. Proceed in blueprint order through **Batch 3** (reactive theme + 7 Classic themes + OKLCH Custom generator), **Batch 4** (Crests, Realm cards/switching, new sidebar, Quick open, Workshop Hosts, phone updates), and **Batch 5** (Arrangements store and 4×2 split panes).

## Open questions

- Three technical items from `documentation/capabilities/realm-workspaces/blueprint.md` remain deferred until Batch 4: Outposts line "recent" ordering, Crest pill overflow behavior, and whether the phone side menu adopts the Crest mobile horizontal-swipe layout.

## Sources

- Specifications: `documentation/capabilities/realm-workspaces/specifications.md`
- Blueprint: `documentation/capabilities/realm-workspaces/blueprint.md`
- ADRs: `documentation/architecture-decision-record/0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md`, `documentation/architecture-decision-record/0031-the-theme-is-reactive-so-a-realm-switch-recolors-the-app-at-once.md`
- Proof: `documentation/verification/2026-12-01-outpost-rename-batch1.md`
- Working state: `documentation/work-in-progress.md`
- Work commit: `8c4e0619` ("Rename realm to Outpost and add persisted-literal migration 0084 (Batch 1)")
