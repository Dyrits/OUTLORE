# Verification: phone layout of the Realm capability (Realm workspaces Batch 10)

Date: 2026-12-02. Starting revision: `27ceba3a` (`worktree/realms-redesign-batch10`). Overall: C1 to C5 proven by unit and render tests; C6 not run (no live window, no device).

## Claims

- **C1.** The side menu holds the Realm's sidebar content (header, search, Needs you, Running, Pins, Outposts, places) with the Crest pill and Workshop at its foot, and no host list.
- **C2.** Quick open on the phone searches the host's quests and Outposts across its Realms, offers the other hosts' Realms by name and the six actions, and opening a quest of another Realm of the host switches Realm and then opens the quest without overwriting the Realm's restored location.
- **C3.** The Outposts sheet lists the active Realm's Outposts pinned first, then the most recently active, then the Borderlands; the chooser sheets list only the active Realm's quests and Outposts.
- **C4.** A quest opens as the pane it was left on; an Arrangement with several panes opens a sheet listing them; choosing one shows that pane and never collapses the saved split; Back closes a full-screen sheet first.
- **C5.** The Look's "follow the system" preference can see the phone's dark mode on Android (`userInterfaceStyle: automatic` plus `expo-system-ui`).
- **C6.** The side menu, the Quick open sheet, the panes sheet and the back-button layering look and behave right in a narrow window and on the Android device.

## Evidence

Recorded on 2026-12-02 in `.worktrees/realms-b10`:

- **C1 (proven for what renders without a window)**: `bun run test apps/app/test/shell/phoneScreens.test.ts` (the side menu renders the Realm header, Search, Outposts with the Borderlands row, The Keep, More and the Workshop, and no Hosts or "Add a host").
- **C2 (the rules proven, the wiring checked by type and review)**: `bun run test apps/app/test/shell/phoneQuickOpenRules.test.ts` (quests and Outposts with their Realms named, other hosts' cards, the choice of each entry kind) and `apps/app/test/shell/quickOpen.test.ts` (the shared ranker the sheet is built around). The Realm-switch-then-open sequencing is reviewed, not unit-run: the pending quest opens in the commit after `useRealmLocations`'s restore lands, which the effect's switch-commit skip implements.
- **C3 (proven)**: `bun run test apps/app/test/shell/phoneChoices.test.ts` (pinned first, then most recently active, "Pinned · N quests") and `apps/app/test/shell/phoneSelection.test.ts` with `apps/app/test/shell/phoneRealm.test.ts` (the Realm-scoped reconciliation the chooser sheets stand on).
- **C4 (proven)**: `bun run test apps/app/test/shell/phonePanesRules.test.ts` (restore of the left pane, the sheet's tree order, the record that never collapses a split, the chosen pane's recency, the rows' names) and `apps/app/test/shell/phoneShell.test.ts` (Back closes a full-screen sheet before the layers beneath).
- **C5 (proven against the platform's docs, not on a device)**: [Expo's color themes guide](https://docs.expo.dev/guides/color-schemes/) read on 2026-12-02: `userInterfaceStyle: "light"` restricts the app to light on Android, and `expo-system-ui` is required for the property to apply in a development build; the diff sets `"automatic"` and installs `expo-system-ui@58.0.7`.
- Also run: the focused suites `apps/app/test/crest`, `apps/app/test/realms`, `apps/app/test/shell/arrangement*`, `apps/app/test/shell/realmSidebar.test.ts`, `apps/app/test/shell/realmLocations.test.ts`, and the whole of `apps/app` (178 test files, 1503 tests passed, 4 skipped); `bunx tsc --noEmit` in `apps/app` exits 0; Biome clean on `apps/app/src` and `apps/app/test`.

## Reproduce

From the repository root of a checkout of this branch:

```bash
bunx biome check apps/app/src apps/app/test
(cd apps/app && bunx tsc --noEmit)
bun run test apps/app
```

## Not run

Live window, narrow web viewport, and Android device or emulator checks: the side menu's look, the Quick open sheet over the menu, the back-button layering, the panes sheet with a desktop-arranged quest, and the Look following the phone's dark mode. No mounted web test of the sheets exists (the repository has no DOM test library).

## Notes for the device check

- The panes sheet needs a device store holding a multi-pane Arrangement: narrow the desktop window after arranging a quest, or open the app in a phone-width browser on the same device.
- The desktop Quick open mount (Batch 7) will give the same rules a window-centered form; the phone keeps its own entry point (the side menu's Search) and its own files (`phoneQuickOpen.tsx`, `phoneQuickOpenRules.ts`).
- The Arrangement's pane ids are thread ids and the quest's root pane is its `topThreadId`; Batch 8's desktop wiring must use the same ids and the same host key (`activeRealm.hostId`) for a quest's arrangement to travel between the wide and narrow windows of one device.

## After PR #25's review (CHG-0914, 2026-12-03)

- **C2**: the restore the pending quest waits for is now unit-run: `apps/app/test/shell/useRealmLocations.test.ts` shows that a Realm switch from Home or the Chronicle restores a location of its own. The effect inside `narrowShell.tsx` that opens the quest is still reviewed only.
- **C4**: `phonePanesRules.test.ts` now also shows that a desktop split of the channel beside one pane keeps its shape and the channel's fold when the phone shows another pane, and the new `usePhonePanes.test.ts` that a panes sheet does not follow the owner into another quest.
- **C6**: still not run, and it now includes the panes sheet as a modal dialog (its place on Android with the system bars, and its focus on web).

