# Verification: Rename `realm` to `Outpost` and migration `0084` (Realm workspaces Batch 1)

Date: 2026-12-01. Starting revision: `8a53245a` (`worktree/realms-redesign`). Overall: C1 proven, C2 proven, C3 proven.

## Claims

- **C1.** Migration `0084_rename_realm_to_outpost` idempotently rewrites persisted `connector_choices.kind` (`Realm` to `Outpost`), replaces `connector_choices_realm` with `connector_choices_outpost`, renames `realm_archived_quests` to `outpost_archived_quests` and `messages.realm_path`/`suggestions.realm_path` to `outpost_path`, rewrites stored `#realm:<id>` tokens in `messages` and `suggestions` to `#outpost:<id>` (keeping `messages_fts` synced), and migrates `settings` JSON `$.backgroundCheckIns.realmIds` to `$.backgroundCheckIns.outpostIds` without losing data. Source: ADR 0030, `documentation/capabilities/realm-workspaces/blueprint.md` (Step 1), and `SPEC-01`.
- **C2.** No former `realm` identifier survives for what is now an Outpost across `packages/` and `apps/` (excluding historical `*StoreMigrations.ts`, `store.test.ts`, vendored `packages/service/vendor/mcp-icloud.cjs`, and RFC HTTP `WWW-Authenticate` `realm="..."` fixtures in `githubListing.test.ts` and `mcpOAuth.test.ts`), while the `workspaces` SQLite table and `workspaceId` stay intact. Source: `documentation/capabilities/realm-workspaces/specifications.md` (Acceptance #7) and ADR 0030.
- **C3.** Formatting/linting (`biome check`), 7-workspace typecheck, and unit/integration suites across `packages/contracts`, `packages/service`, and `apps/app` pass after the rename and review refactors. Source: `documentation/capabilities/realm-workspaces/blueprint.md` ("each step leaving the typecheck and the tests green").

## Evidence

- **C1 (proven)**: `CI=1 bunx vitest run packages/service/test/core/latestStoreMigrations.test.ts packages/service/test/core/store.test.ts` passes (2 files, 14 tests). Before `0084_rename_realm_to_outpost` was added, the same migration test failed with `AssertionError` (`expected 'Outpost', received 'Realm'`).
- **C2 (proven)**: On baseline `8a53245a`, the `git grep -ni "realm"` command below returns **2,658** matches; on the working tree it returns **0** matches.
- **C3 (proven)**: `bunx biome check packages apps` passes (1,579 files clean); 7-workspace `bun run typecheck` exits 0 (`desktop`, `@outlore/channel`, `@outlore/contracts`, `@outlore/relay`, `@outlore/controller`, `app`, `@outlore/service`); `CI=1 bun run test packages/contracts apps/app` passes (149 files, 1,248 passed, 6 skipped, 0 failed); `CI=1 bun run test packages/service` passes (267 files passed, 4 skipped; 2,317 passed, 24 skipped, 0 failed); and after applying review fixes (`STD-01`–`STD-08`, `SPEC-01`–`SPEC-03`), all 5 affected test files (48 tests) pass.

## Reproduce

```bash
bunx biome check packages apps
git grep -ni "realm" -- packages apps \
  ':(exclude)packages/service/src/core/*StoreMigrations.ts' \
  ':(exclude)packages/service/test/core/store.test.ts' \
  ':(exclude)packages/service/vendor/*' \
  ':(exclude)packages/service/test/connectors/githubListing.test.ts' \
  ':(exclude)packages/service/test/connectors/oauth/mcpOAuth.test.ts'
CI=1 bunx vitest run \
  packages/service/test/core/latestStoreMigrations.test.ts \
  packages/service/test/core/store.test.ts \
  packages/contracts/test/marks.test.ts \
  packages/contracts/test/outpostSlugs.test.ts \
  packages/service/test/policy/ownerRequests.test.ts
```

Before/after check for C2: replace `--` with `8a53245a --` in the `git grep` command above to observe 2,658 matches on the starting commit versus 0 matches on the end state.
