# Verification: Crests, Realm cards & switching, Realm sidebar, Quick open, and Workshop Hosts (Realm workspaces Batch 4)

Date: 2026-12-02. Starting revision: `43b19df4` (`worktree/realms-redesign-batch3`). Overall: C1 proven, C2 proven, C3 proven, C4 proven; live window/Android visual check deferred to human inspection.

## Claims

- **C1.** Crests (`apps/app/src/crest/`) deterministically derive stable shield + emblem defaults (`crestOf`), shuffle cleanly (`shuffleCrest`), maintain WCAG 2.1 >= 4.5:1 ink on shield fills across hues (`crestColorsOf`), and render in both **Icons** and **Dots** modes (`CrestPill`, preference persisted via `useCrestPillStyle`, editable in `LookCard` and shown in the phone side menu). Source: `CHG-0863`, `CHG-0866`, `specifications.md`.
- **C2.** Device-local Realm cards (`apps/app/src/realms/realmCards.ts`) cache only card fields (stripping content, defaultCompanion, presets, timestamps per ADR 0030), merge live host Realms with cached cards of other hosts (`reachable: false` when unreachable), and `RealmProvider` drives `ThemeProvider` in `App.tsx` plus `activeRealmId` in `connectorsSection.tsx` and all three `ReadChronicle` callers. Source: `ADR 0030`, `blueprint.md` (Realm cards & Realm switch).
- **C3.** `RealmSidebar` (`apps/app/src/shell/realmSidebar/`) orders Outposts pinned-then-recent capped at 4 with `+N` overflow and flyout, displays `Needs you`, `Running`, and compact single-row Pins; `QuickOpenModal` (`apps/app/src/shell/quickOpen/`) ranks empty-query recent quests + 6 actions and non-empty current Realm -> host's other Realms -> other hosts' Realms by name only -> actions; `HostsCard` (`apps/app/src/settings/hostsCard.tsx`) manages hosts in the Workshop. Source: `CHG-0867`, `specifications.md`, `blueprint.md`.
- **C4.** Formatting/linting (`biome check`), 7-workspace typecheck, and all `apps/app` and `apps/desktop` test suites pass. Source: `blueprint.md`.

## Evidence

- **C1 (proven)**: `bun run test apps/app/test/crest/crest.test.ts` passes (11/11 tests).
- **C2 (proven)**: `bun run test apps/app/test/realms/realmCards.test.ts` passes (9/9 tests).
- **C3 (proven)**: `bun run test apps/app/test/shell/realmSidebar.test.ts apps/app/test/shell/quickOpen.test.ts apps/app/test/settings/hostsCard.test.ts` passes (3 files, 16/16 tests).
- **C4 (proven)**: `bunx biome check packages apps` passes across 1,635 files; 7-workspace `bun run typecheck` exits 0; `bun run test apps/app/test/ apps/desktop/test/` passes (167/167 files, 1,441 passed, 6 skipped, 0 failed).

## Reproduce

```bash
bunx biome check packages apps
bun run typecheck
bun run test \
  apps/app/test/crest/crest.test.ts \
  apps/app/test/realms/realmCards.test.ts \
  apps/app/test/shell/realmSidebar.test.ts \
  apps/app/test/shell/quickOpen.test.ts \
  apps/app/test/settings/hostsCard.test.ts
```

## Not verified here

- Visual appearance and live interaction in desktop Electron window and Android app (requires human review).
