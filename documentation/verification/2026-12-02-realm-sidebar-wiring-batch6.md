# Verification: Realm sidebar, desktop Crest switcher, and Realm-scoped lists (Realm workspaces Batch 6)

Date: 2026-12-02. Starting revision: `b808a098` (`worktree/realms-redesign-batch6`). Overall: C1 to C4 proven by unit and render tests, within the limits written under C3; C5 not run (no live window).
CodeRabbit's first review of PR #21 found defects under C1, C2 and C4, and an untrue part of C3; CHG-0898 fixes the defects and rewrites C3, with its own evidence below.
Its second review found further defects under C1 and C4 and two holes in the data-folder guard; CHG-0910 fixes them, with its own evidence below.

## Claims

- **C1.** Quests and Outposts are listed for the active Realm only, and every creation names it.
- **C2.** Each host and Realm keeps its own open location, and a switch never touches a typed draft.
- **C3.** `RealmSidebar` carries the pieces of the specification's sidebar section that the app can show today.
  Manual reordering of Outposts by drag was removed with the old sidebar and has no replacement: the Outposts line orders pinned ones first, then the most recently active (the agreed order).
  Moving a quest by drag was removed with it, and the move itself stays reachable from the quest panel.
- **C4.** The quest's Pin action and the flyout rules behave as specified.
- **C5.** The sidebar looks and behaves right in the Electron window, in a browser, and in the Islands layout.

## Evidence

- **C1 (proven)**: `bun run test apps/app/test/realms/realmScope.test.ts apps/app/test/lore apps/app/test/outposts/newOutpostRequest.test.ts packages/service/test/work/outpostArchiveSafety.test.ts packages/service/test/work/realmPlacement.test.ts`.
- **C2 (proven)**: `bun run test apps/app/test/shell/realmLocations.test.ts apps/app/test/shell/location.test.ts` (the draft test keeps the unsent text while another Realm shows and brings the left location back).
- **C3 (proven for what renders without a window)**: `bun run test apps/app/test/shell/realmSidebar.test.ts apps/app/test/shell/activityRules.test.ts` and `apps/app/test/shell/outpostFlyout.test.ts`.
- **C3, removed and kept actions (read in the code on 2026-12-02, not driven)**: no file under `apps/app/src` sends `ReorderOutposts`, and `reorderedOutpostIds` (`shell/questTree.ts`) is called only by its test.
  A quest opened from the sidebar offers the top bar's quest panel button (`shell/topBar.tsx`), and the panel's Outpost row (`quests/questPanel.tsx`, for a quest that is neither an errand nor a Ritual) opens `QuestOutpost`, which confirms through `MoveQuestModal` and sends `MoveQuest`.
  The other actions of the old sidebar were not audited one by one, so this proof makes no claim that none of them was lost.
- **C4 (proven)**: `bun run test apps/app/test/quests/pinAction.test.ts apps/app/test/shell/outpostFlyout.test.ts`.
- **Review fixes (CHG-0898, proven without a window)**: `bun run test apps/app/test/shell/useRealmLocations.test.ts apps/app/test/shell/useStartQuest.test.ts apps/app/test/realms/useRealmSelection.test.ts apps/app/test/shell/realmSidebar.test.ts apps/app/test/shell/outpostFlyout.test.ts`.
  The first three mount the hooks with real React effects under a `RealmProvider` over fake hosts; the keyed sidebar that closes a flyout on a Realm switch, the Lore screen, and the other quest and Reply completions have no mounted test.
- **Second review fixes (CHG-0910, proven without a window)**: `bun run test apps/desktop/test/instance.test.ts apps/app/test/realms/realmHostSwitch.test.ts apps/app/test/shell/useFocusReturn.test.ts packages/service/test/work/outpostFolderRealm.test.ts`.
  The focus rules are proven on a stand-in page; that the chips and the flyout hand the hook real elements is covered by the typecheck only.
- **C5 (not run)**: needs the owner's eyes; see the changelog's Not run line.

## Reproduce

```bash
bunx biome check packages apps
bun run typecheck
bun run test apps/app packages/service/test/work/outpostArchiveSafety.test.ts packages/service/test/work/realmPlacement.test.ts
```

## Not run

Live Electron window, browser and Android device visual checks: the flyout's position over the panes, the Escape key with a floating sidebar behind it, and the Crest pill's width beside the Workshop button.
