# Verification: split panes and saved Arrangements wired into the app (Realm workspaces Batch 8)

Date: 2026-12-02. Starting revision: `27ceba3a` (`worktree/realms-redesign-batch8`). Overall: C1 to C5 proven by tests of rules and hooks in plain Node; C6 proven only as far as a bundle builds; C7 not run (no live window).

## Claims

- **C1.** An opened errand stands right of its source, waits until the quest's thread list names it, and with all eight slots taken replaces the least recently used pane and says which.
- **C2.** A quest's Arrangement is saved for its host and quest and shown again after a visit to another quest and from a fresh read of the store; the new-errand pane is never saved, and closing a quest's last pane forgets the record.
- **C3.** Split, Close, Reopen last closed pane and the new errand taking its starter's place act on the tree as the specification says, within 4 columns and 2 rows.
- **C4.** The channel takes no column while folded away, comes back left of every row, and stays open into the next quest.
- **C5.** A Pin with two saved panes or more maps them and shows the most urgent state among them; otherwise it is a plain row.
- **C6.** The web app builds with the new pane host.
- **C7.** The panes, notches, dividers, menu, drag and notice look and behave right in the Electron window, in a browser, and in both layouts.

## Evidence

- **C1 (proven)**: `bun run test apps/app/test/shell/paneFlows.test.ts apps/app/test/shell/paneRequests.test.ts apps/app/test/shell/paneHostRules.test.ts`.
- **C2 (proven)**: `bun run test apps/app/test/shell/paneFlows.test.ts apps/app/test/shell/usePaneTree.test.ts apps/app/test/shell/arrangementStore.test.ts`.
- **C3 (proven)**: `bun run test apps/app/test/shell/paneFlows.test.ts apps/app/test/shell/paneTreeEdits.test.ts apps/app/test/shell/closedPanes.test.ts apps/app/test/shell/arrangement.test.ts apps/app/test/shell/usePaneAsks.test.ts`.
- **C4 (proven for the tree)**: `bun run test apps/app/test/shell/paneTreeEdits.test.ts apps/app/test/shell/usePaneTree.test.ts apps/app/test/shell/paneMarks.test.ts`.
- **C5 (proven for the rules and the rows' structure)**: `bun run test apps/app/test/shell/pinPaneMap.test.ts apps/app/test/shell/realmSidebar.test.ts`.
- **C6 (proven)**: `bunx expo export --platform web` in `apps/app` bundled 1,192 modules; nothing was run in a browser.
- **C7 (not run)**: needs the owner's eyes.

## Reproduce

```bash
bunx biome check apps/app
(cd apps/app && bunx tsc --noEmit)
bun run test apps/app
```

## Not run

Live Electron window, browser and Android checks, and a mounted web test of `PaneHost`, the pane menu, the notches and the drag (the repository has no DOM test library).
To check by eye: restore after a quest switch and a restart, dividers on both axes in Islands and Flat, the channel's notch beside a two-row quest, a folded pane keeping its tab and scroll, dragging a pane over a message box, the replaced-pane notice, and the Pin's map in the sidebar.
Run a development build only on a copy of the data folder, never on the installed app's own.
