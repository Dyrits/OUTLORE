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

## Update (CHG-0882)

Subtree minimum-width LRU folding (`arrangementWidths.ts`), D4 open fallback (`arrangementOpening.ts`), Effect Schema decoding with saved folded panes, `openedAt`, 4×2/duplicate rejection and newer-version protection (`arrangementRecord.ts`, `arrangementStore.ts`), pure reducer transitions (`paneTreeState.ts`), effect/debounced persistence and live `validPaneIds` pruning (`usePaneTree.ts`), per-row `PaneNotches` and `onLayout` stage measurement (`arrangementNotches.ts`, `paneTreeHost.tsx`), and accessible keyboard/touch dividers (`paneDividerRules.ts`, `paneDividerBar.tsx`) are covered by 5 test files (37 tests, including 200 seeded random property trees and `PaneTreeHost` markup checks). `PaneTreeHost` and `usePaneTree` remain unwired into the app until a follow-up PR.

## Update (CHG-0886)

`arrangementResize.ts` (`setSplitWeights`, `resizeSplit`, `resizedWeightsOf`) and `arrangementLayout.ts` now emit dividers between consecutive visible children across folded panes and distribute updated stored weights across all visible children to match dragged displayed widths while preserving folded children's stored weights and 380 px floors. All 5 test files (40 tests, including `arrangementDividers.test.ts` regressions for 3-pane clamped drags and explicitly/width-folded middle panes) pass, along with `bunx biome check apps/app` (0 errors) and `cd apps/app && bun run typecheck` (exit 0).

## Reproduce

```bash
bunx biome check packages apps
cd apps/app && bunx tsc --noEmit
bun run test \
  apps/app/test/shell/arrangement.test.ts \
  apps/app/test/shell/arrangementDividers.test.ts \
  apps/app/test/shell/arrangementStore.test.ts \
  apps/app/test/shell/paneTreeState.test.ts \
  apps/app/test/shell/paneTreeHost.test.ts
```

## Not verified here

- Wiring `PaneTreeHost` and `usePaneTree` into the running app (follow-up PR).
- Live drag-and-drop, keyboard focus/arrow-key resize, and Android touch divider interaction (requires human inspection once wired).
