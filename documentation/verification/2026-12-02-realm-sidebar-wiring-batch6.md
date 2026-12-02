# Verification: Realm sidebar, desktop Crest switcher, and Realm-scoped lists (Realm workspaces Batch 6)

Date: 2026-12-02. Starting revision: `b808a098` (`worktree/realms-redesign-batch6`). Overall: C1 to C4 proven by unit and render tests; C5 not run (no live window).

## Claims

- **C1.** Quests and Outposts are listed for the active Realm only, and every creation names it.
- **C2.** Each host and Realm keeps its own open location, and a switch never touches a typed draft.
- **C3.** `RealmSidebar` carries the pieces of the specification's sidebar section that the app can show today, and nothing the owner could do before became unreachable.
- **C4.** The quest's Pin action and the flyout rules behave as specified.
- **C5.** The sidebar looks and behaves right in the Electron window, in a browser, and in the Islands layout.

## Evidence

- **C1 (proven)**: `bun run test apps/app/test/realms/realmScope.test.ts apps/app/test/lore apps/app/test/outposts/newOutpostRequest.test.ts packages/service/test/work/outpostArchiveSafety.test.ts packages/service/test/work/realmPlacement.test.ts`.
- **C2 (proven)**: `bun run test apps/app/test/shell/realmLocations.test.ts apps/app/test/shell/location.test.ts` (the draft test keeps the unsent text while another Realm shows and brings the left location back).
- **C3 (proven for what renders without a window)**: `bun run test apps/app/test/shell/realmSidebar.test.ts apps/app/test/shell/activityRules.test.ts` and `apps/app/test/shell/outpostFlyout.test.ts`.
- **C4 (proven)**: `bun run test apps/app/test/quests/pinAction.test.ts apps/app/test/shell/outpostFlyout.test.ts`.
- **C5 (not run)**: needs the owner's eyes; see the changelog's Not run line.

## Reproduce

```bash
bunx biome check packages apps
bun run typecheck
bun run test apps/app packages/service/test/work/outpostArchiveSafety.test.ts packages/service/test/work/realmPlacement.test.ts
```

## Not run

Live Electron window, browser and Android device visual checks: the flyout's position over the panes, the Escape key with a floating sidebar behind it, and the Crest pill's width beside the Workshop button.
