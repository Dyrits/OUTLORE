# Verification: Crests, Realm cards & switching, Realm sidebar, Quick open, and Workshop Hosts (Realm workspaces Batch 4)

Date: 2026-12-02. Starting revision: `43b19df4` (`worktree/realms-redesign-batch3`). Overall: C1 proven, C2 partly proven (see the correction below), C3 proven for the pure rules only, C4 proven; live window/Android visual check deferred to human inspection.

## Claims

- **C1.** Crests (`apps/app/src/crest/`) deterministically derive stable shield + emblem defaults (`crestOf`), shuffle cleanly (`shuffleCrest`), maintain WCAG 2.1 >= 4.5:1 ink on shield fills across hues (`crestColorsOf`), and render in both **Icons** and **Dots** modes (`CrestPill`, preference persisted via `useCrestPillStyle`, editable in `LookCard` and shown in the phone side menu). Source: `CHG-0863`, `CHG-0866`, `specifications.md`.
- **C2.** Device-local Realm cards (`apps/app/src/realms/realmCards.ts`) cache only card fields (stripping content, defaultCompanion, presets, timestamps per ADR 0030), merge live host Realms with cached cards of other hosts (`reachable: false` when unreachable), and `RealmProvider` drives `ThemeProvider` in `App.tsx` plus `activeRealmId` in `connectorsSection.tsx` and all three `ReadChronicle` callers. Source: `ADR 0030`, `blueprint.md` (Realm cards & Realm switch).
- **C3.** `RealmSidebar` (`apps/app/src/shell/realmSidebar/`) orders Outposts pinned-then-recent capped at 4 with `+N` overflow and flyout, displays `Needs you`, `Running`, and compact single-row Pins; `QuickOpenModal` (`apps/app/src/shell/quickOpen/`) ranks empty-query recent quests + 6 actions and non-empty current Realm -> host's other Realms -> other hosts' Realms by name only -> actions; `HostsCard` (`apps/app/src/settings/hostsCard.tsx`) manages hosts in the Workshop. Source: `CHG-0867`, `specifications.md`, `blueprint.md`.
- **C4.** Formatting/linting (`biome check`), 7-workspace typecheck, and all `apps/app` and `apps/desktop` test suites pass. Source: `blueprint.md`.

## Evidence

- **C1 (proven)**: `bun run test apps/app/test/crest/crest.test.ts` passes (11/11 tests).
- **C2 (partly proven)**: `bun run test apps/app/test/realms/realmCards.test.ts` passes (9/9 tests). It covers the card helpers and a static render of `RealmProvider`; it does not switch Realms or exercise `ThemeProvider`, `connectorsSection.tsx` or the `ReadChronicle` callers, so that wiring is unverified.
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

## Correction (CHG-0878)

At this revision `RealmSidebar` and `QuickOpenModal` were defined but mounted nowhere, the sidebar in use still listed every Realm's quests and Outposts, cards of other hosts were always dimmed, and Realm cards and the theme were not kept on Android. C3 holds for the pure rules its tests cover, not for a usable screen. CHG-0878 fixes the review findings; `RealmSidebar` and Quick open are still not mounted.

## Update (CHG-0881)

CHG-0881 closes the remaining Batch 4 internal review findings (`B4-05` to `B4-07`, `B4-09`, `B4-10`, `B4-13` to `B4-18`, `B4-S06`, `B4-S07`, `B4-S12`, `B4-S16`, `B4-S17`, `SM-1`, `SM-3`, `SM-5`).
Dead `crestOf` was removed (C1 now covers `shuffleCrest` and `crestColorsOf`); `CrestPill` persists its preference in `deviceStorage`, draws its own hover label, meets 24×24 / 44×44 touch targets, and marks unreachable Realms visibly in both Icons and Dots modes.
`App.tsx` now mounts one `RealmProvider` above pairing, connecting, and shell screens and one `ThemeProvider` inside `RealmThemeBridge`, adopts a device's stored theme and Look into seeded Iskios once (D6), prunes cached cards of unpaired hosts only once hosts load, and shows `<Realm>'s host is unreachable` with Retry and `CrestPill` on the connecting screen.
`realmStore.test.ts` (7 tests) now exercises real `ServiceClient.connectThrough` fake host links for in-place Realm switching, two hosts both carrying `iskios`, passing `useRealms()` cards into `CrestPill` and `ThemeProvider`, unreachable-host isolation and `ConnectingScreen`, D6 one-time adoption, and host-list pruning; `themeHistory.test.ts` (2 tests) verifies per-`(host, Realm)` Undo isolation; all `vi.mock` module mocks are removed from `crest.test.ts`, `hostsCard.test.ts`, `quickOpen.test.ts`, and `realmSidebar.test.ts`.
Not delivered yet: `RealmSidebar`, `QuickOpenModal`, the desktop Crest switcher, the split-pane host, and Realm management UI remain unwired until follow-up PRs.

## Update (CHG-0888)

CHG-0888 answers CodeRabbit's third round on PR #18: host removal no longer overrides a host chosen while it is pending, the Realm store applies only the newest `ListRealms` answer, forgets removed hosts completely, and never restores pruned cards from refused storage, the device theme adoption is conditional on the host (`shouldRequireSeededAppearance`) and its completion is kept in session state, Quick open ignores key code 229 and moves focus with arrow keys on a row, the phone bar closes the previous Realm's screen on a Realm switch, and Borderlands quests and connector choices target the listed active Realm.
Each is covered by a test that failed first; the cross-host Realm selection is exercised in `realmHostSwitch.test.ts` over shared storage, without the Android secure store itself.
The `QuickOpenModal` focus restore and arrow-key row focus are covered by the pure helpers only: no mounted web test exists, as the repository has no DOM test library.

## Not verified here

- The Borderlands connector panel and the `ReadChronicle` callers in a mounted app.
- Visual appearance and live interaction in the desktop Electron window and Android app (requires human review).
- Quick open focus restore and row focus in a mounted web page, and Realm selection across a host switch on an Android device.
