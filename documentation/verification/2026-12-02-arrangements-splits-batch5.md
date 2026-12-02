# Verification: Arrangements store and 4×2 split panes (Realm workspaces Batch 5)

Date: 2026-12-02. Starting revision: `f0190913` (`worktree/realms-redesign-batch4`). Overall: C1 proven, C2 proven, C3 proven; live desktop drag/resize interaction deferred to human inspection.

## Claims

- **C1.** Pure `Arrangement` split tree (`apps/app/src/shell/arrangement/arrangement.ts`) enforces at most 4 columns, 2 rows, and 8 panes total, collapses single-child splits, flattens same-axis splits, normalizes weights, and supports `openPane`, `splitDown`, `dropOnEdge`, `closePane`, `resizeSplit`, and `pruneArrangement`. Source: `CHG-0863`, `CHG-0864`, `specifications.md` (Acceptance #3, #4).
- **C2.** 2D layout (`arrangementLayout.ts`) enforces the 380 px minimum pane width by folding least-recently-used panes per horizontal split and expanding surviving columns; `arrangementStore.ts` persists per-host per-quest Arrangements under `"outlore:arrangements-1"`, drops deleted errands while keeping the surviving shape, orders recent quests for Quick open, and handles corrupt JSON safely. Source: `specifications.md` (Acceptance #4, #5), `blueprint.md` (Arrangement & Arrangement store).
- **C3.** `usePaneTree.ts` and `paneTreeHost.tsx` compile cleanly under 7-workspace `bun run typecheck`, pass Biome, and pass all unit tests. Source: `blueprint.md`.

## Evidence

- **C1 & C2 (proven)**: `bun run test apps/app/test/shell/arrangement.test.ts apps/app/test/shell/arrangementStore.test.ts` passes (2 files, 15/15 tests).
- **C3 (proven)**: `bunx biome check` passes (0 errors); `bun run --filter app typecheck` exits 0; pre-commit hook runs Biome, 7-workspace typecheck, and related tests cleanly.

## Correction (CHG-0879)

At this revision dividers were computed on a copy of the tree pruned of folded panes while resizes applied to the whole tree, a drag started from the stored weight rather than the boundary as shown, and arrangements were not kept on Android. `PaneTreeHost` and `usePaneTree` are not mounted in the app, so C3 covers compilation and unit tests only. `apps/app/test/shell/arrangementDividers.test.ts` now covers the divider fixes.

## Reproduce

```bash
bunx biome check packages apps
bun run typecheck
bun run test \
  apps/app/test/shell/arrangement.test.ts \
  apps/app/test/shell/arrangementStore.test.ts
```

## Not verified here

- Live drag-and-drop and resize interaction in the desktop Electron window (requires human inspection).
