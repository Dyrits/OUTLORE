# Verification: Top-level Realms, Iskios migration, Realm scopes, and activity feed (Realm workspaces Batch 2)

Date: 2026-12-02. Starting revision: `8d898237` (`worktree/realms-redesign`). Overall: C1 proven, C2 proven, C3 proven, C4 proven, C5 proven; app UI appearance and active-Realm shell wiring deferred to Batches 3 and 4.

## Claims

- **C1.** Migration `0085_realms` idempotently creates the `realms` table, seeds default Realm **Iskios** (`defaultRealmId`), adds `realm_id` and `pinned_at` on `workspaces` and `missions` (backfilled to **Iskios**), adds `realm_id` on `intels`/`intel_changes`/`connector_choices`, migrates host-wide Borderlands connector choices to per-Realm rows under **Iskios**, and preserves every existing Outpost, quest (owner, Chronicler, Companion, Ritual), archived record, standing permission, and lore entry on both upgraded and fresh stores. Source: `documentation/capabilities/realm-workspaces/specifications.md` (Acceptance #1), `blueprint.md` (Step 2).
- **C2.** Realm CRUD, unique active names, reordering, last-Realm refusal, delete preview counts, empty delete vs non-empty archive (reusing Outpost archive and `endMission` so running turns halt, Rituals switch off, and `done_at` is preserved), whole restore (with optional rename on collision and refusal of individual Outpost/quest restores while the Realm is archived), explicit erase via `deleteQuests` (surviving startup recovery with zero resurrected rows), and host-side Pins (hidden server-side while archived and restored with their item) behave as agreed. Source: `specifications.md` (Acceptance #9, #10).
- **C3.** `questPlacement.ts` enforces that every quest in an Outpost shares its Outpost's Realm across quest start, cross-Realm move refusal, Companion creation, and archive/restore; optional `realmId` and `isCompanionChosen` route new Borderlands quests, Outposts, and Realm default Companion / preset tiers (`realmCompanions.ts`). Source: `specifications.md` (Acceptance #8), `blueprint.md` (Quest placement invariant).
- **C4.** Realm scopes isolate Lore (agent tools `save_intel`/`search_intel`/`update_intel` accepting `realm`, change approval/undo/history carrying `realmId`, Thread > Quest > Outpost > Realm > Global read order, `ListIntel.realmId` filter, single-Realm widening proposals) and Connectors (per-Realm and per-Realm Borderlands choices, default On with Off overrides through `readSubject`, MCP tool listing, and `ReadConnectorChoices`). Source: `specifications.md` (Acceptance #8), owner decisions 2026-12-01.
- **C5.** `ReadRealmActivity` returns exact `Needs you` (every `Attention` thread) and `Running` rows for quests and errands with thread-level `since` and errand-scoped `errandCount`, `ReadChronicle` filters every item kind by `realmId`, and Biome, 7-workspace typecheck, and all test suites pass. Source: `specifications.md` (Acceptance #6), `blueprint.md`.

## Evidence

- **C1 (proven)**: `bun run test packages/service/test/core/latestStoreMigrations.test.ts` passes (15 tests covering before/after row counts, standing permissions, archived Outposts/quests, Rituals, Chronicler/Companion quests, per-Realm Borderlands migration, and fresh stores).
- **C2 (proven)**: `bun run test packages/service/test/work/realmRecords.test.ts packages/service/test/work/realmLifecycle.test.ts packages/service/test/work/realmErasing.test.ts packages/service/test/work/realmPins.test.ts` passes (4 files, 40 tests, including startup-recovery erase check and archive/restore Pin visibility).
- **C3 (proven)**: `bun run test packages/service/test/work/realmPlacement.test.ts packages/service/test/work/realmCompanion.test.ts` passes (2 files covering cross-Realm move refusal, Companion Realm inheritance, Borderlands/Outpost creation in non-default Realms, and Realm default Companion + tier presets).
- **C4 (proven)**: `bun run test packages/service/test/lore/ packages/service/test/connectors/realmConnectors.test.ts packages/service/test/connectors/availability.test.ts` passes (11 lore files / 126 tests including 24 in `realmLore.test.ts`; connector suites pass 425/425 active tests).
- **C5 (proven)**: `bun run test packages/service/test/work/realmActivity.test.ts packages/service/test/work/realmChronicle.test.ts` passes (34 tests); `bunx biome check packages apps` passes across 1,602 files; 7-workspace `bun run typecheck` exits 0 (`desktop`, `@outlore/channel`, `@outlore/contracts`, `@outlore/relay`, `@outlore/controller`, `app`, `@outlore/service`); full suites pass across `packages/contracts` (9/9 files, 49 tests), `apps/app` (140/140 files, 1,199 passed, 6 skipped), and `packages/service` (278/278 active files, 2,543 passed, 24 skipped by sandbox/live).

## Reproduce

```bash
bunx biome check packages apps
bun run typecheck
bun run test \
  packages/service/test/core/latestStoreMigrations.test.ts \
  packages/service/test/work/realmRecords.test.ts \
  packages/service/test/work/realmLifecycle.test.ts \
  packages/service/test/work/realmErasing.test.ts \
  packages/service/test/work/realmPins.test.ts \
  packages/service/test/work/realmPlacement.test.ts \
  packages/service/test/work/realmCompanion.test.ts \
  packages/service/test/work/realmActivity.test.ts \
  packages/service/test/work/realmChronicle.test.ts \
  packages/service/test/lore/realmLore.test.ts \
  packages/service/test/connectors/realmConnectors.test.ts
```

## Not verified here

- App UI appearance, instant theme recoloring (Acceptance #10), and wiring `apps/app` `ReadChronicle` / `connectorsSection` to the active Realm belong to Batches 3 and 4.
