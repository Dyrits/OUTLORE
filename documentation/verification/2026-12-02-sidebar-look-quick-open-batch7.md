# Verification: the sidebar's agreed look and Quick open mounted (Realm workspaces Batch 7)

Date: 2026-12-02. Starting revision: `27ceba3a` (`worktree/realms-redesign-batch7`, from Batch 6). Overall: C1 to C5 proven by unit and render tests and the typecheck; C6 not run (no live window).

## Claims

- **C1.** The sidebar shows the usage once (the header's ring and its popover) and the failure notice once, and nothing the owner could reach before became unreachable (Lore and Archive on the Workshop's gear menu, New Outpost in the "+N" list).
- **C2.** The sidebar renders the options-3 prototype's pieces: the header's Crest, name, host, Chronicle tag and usage ring, the bordered search row with its shortcut hint, amber Needs you and Running cards with muted empty hints, quiet Pinned rows, calm Outposts chips with the Borderlands and Rituals, and the floating dock with the Workshop gear and the Crest pill.
- **C3.** Quick open ranks as specified: the current Realm's quests, errands and Outposts first, then the host's other Realms' quests (with their Crests), then other hosts' Realms by name only, then the actions; an empty field lists the recently opened quests then the actions; the Outpost chooser lists the Realm's Outposts only.
- **C4.** Choosing a row maps to the right command: open a quest (with its top thread recorded through `markArrangementOpened`), open an errand, open a channel, start a quest in an Outpost, switch Realm for another Realm's quest, switch host for another host's Realm card, and run the six actions.
- **C5.** The chords behave per platform (D3): the desktop app takes ⌘K/⌘T (Ctrl on not-a-Mac) and a plain browser takes the Option or Alt variants matched on the physical key, and each action's chord runs while the window is open.
- **C6.** The look and the interactions behave in the Electron window, the browser and the Islands layout.

## Evidence

- **C1 and C2 (proven for what renders without a window)**: `bun run test apps/app/test/shell/realmSidebar.test.ts` (the header, the search row, the dock, the Workshop menu, the hints, the notice shown once, and the Outposts line without the Lore and Archive chips).
- **C3 (proven)**: `bun run test apps/app/test/shell/quickOpen.test.ts` (ranking, errands, grouping, the chooser, and the modal's empty and failure states) and the service's `bun run test packages/service/test/work/errandSearch.test.ts` (the `SearchErrands` query: case-insensitive title match, the Realm's unarchived quests only, the quest's own thread excluded, newest quests first, at most 20).
- **C4 (proven)**: `bun run test apps/app/test/shell/quickOpenSelection.test.ts apps/app/test/shell/quickOpenItems.test.ts` (the choice-to-command mapping and the item builders with Crests and top threads).
- **C5 (proven)**: `bun run test apps/app/test/shell/quickOpenShortcuts.test.ts` (the chords per platform) and `apps/app/test/shell/quickOpenKeys.test.ts` (Enter scoping and key code 229).
- **Checks**: `bunx biome check` on the changed files and `apps/app` `bunx tsc --noEmit` pass (2026-12-02, on this worktree).

## After review (CHG-0911, 2026-12-03)

- C1, C2 and C5 did not hold in full: the ring's popover painted under the search row and the body, the refusal above the dock had no vertical anchor, and an action's chord did nothing while the query hid its row. [CHG-0911](../changelog/0.3.0-Experimental.md) fixes these with the other findings of the review of PR #22.
- The popover's stacking and the refusal's place were checked in headless Chrome on a static render of the sidebar with a stand-in popover, not on a live window.
- `bun run test apps/app/test/shell apps/app/test/realms` passes (442 tests).

## Reproduce

```bash
cd .worktrees/realms-b7
bunx biome check apps/app/src/shell packages/contracts/src packages/service/src/work apps/app/test packages/service/test
(cd apps/app && bunx tsc --noEmit)
bun run test apps/app/test/shell packages/contracts/test packages/service/test/work/errandSearch.test.ts
```

## Not run

Live Electron window, browser and Android device visual checks: the real ring popover over the sections in a live window, the dock's shadow in the three layouts (docked, overlay, Islands), the chip row's wrap at a narrow rail, the Quick open window's placement over the panes, and the Option chords in a real plain browser. No DOM test library exists for a mounted web test of the focus trap. The cross-realm quest open follows the phone's proven pending-quest pattern, but no live switch was driven.
