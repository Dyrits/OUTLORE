# Proof: the window's parts ask the frame for their role

- **Verdict:** not proven overall: what a test can decide is proven; that the window looks as before in both layouts was not seen, and no live app was run.
- **Work:** `1650f2d`..the commit that last changes this record, on `iterate/island-frame`
- **Agreement:** CHG-1035 in the [0.4.2 changelog](../changelog/0.4.2-Experimental.md)
- **Environment:** Linux cloud container, plain Node 22 (not Electron), react-native-web static markup
- **Date:** 2026-12-20

## Claims

| # | Claim | Check | Verdict |
| --- | --- | --- | --- |
| C1 | No component branches on a null Islands frame any more | `grep "islands === null"` over `apps/app/src` finds nothing; `useIslandFrame` is read only by `frameRoles.ts` and the layout hooks | proven |
| C2 | In the flat layout the frame has no gap, canvas or island, draws a column as a bordered pane, and keeps Equal widths above the columns | `frameRoles.test.ts` | proven |
| C3 | In the Islands layout the frame carries the gap and canvas, draws a column as an island, and keeps Equal widths in the top bar | `frameRoles.test.ts` | proven (inverting `equalWidthsAt` was caught) |
| C4 | The content panel is an island, nothing where the panes are islands, or a divider in the flat frame | `frameRoles.test.ts` | proven (swapping the two Islands branches and inverting the divider were each caught) |
| C5 | The sidebar overlay stands off the edge on its own side in Islands and is raised while open in flat | `frameRoles.test.ts`, `sidebarOverlayFrame.test.ts` | proven (swapping the sides was caught) |
| C6 | A notch takes the canvas beside that many islands in Islands and the sidebar color in flat; pressed, it dims or takes the active color | `frameRoles.test.ts`, `paneStrip.test.ts` | proven |
| C7 | Every part draws as before in both layouts (window, body, row, top bar, quest column, column slot) | the diff read against the removed styles; the existing `columnSlot`, `questColumnFocus` and `windowLayers` tests | awaiting human judgment |
| C8 | Android and a window too narrow for a sidebar keep the flat frame | `useIslandFrame` is unchanged and decides it; no new test | unproven |

## Evidence

- `node node_modules/vitest/vitest.mjs run apps/app`: 294 files, 2,290 tests passed, 4 skipped.
- `bunx tsc --noEmit` in `apps/app` and `npx biome check apps/app` pass (one info that was there before).
- `packages/service` tests do not run in the cloud (SQLite error under plain Node; the package is unchanged).
- Mutations ran in the checkout and were undone (the file matched its backup afterwards).

## For the owner

1. Look at the window in the Islands layout and in Flat (Workshop, Look): sidebar and its floating overlay, top bar, the content, the quest column, the notches, and Equal widths.
