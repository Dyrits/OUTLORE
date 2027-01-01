# Proof: remove Outpost/Quest overflow menus and align panel resize cursor

- **Verdict:** not proven (C1–C5 proven by tests; C6 awaiting human judgment in a live window)
- **Work:** working tree on `1362bfa7` (`origin/main`, branch `fix/sidebar-menus-and-resize-cursor`)
- **Agreement:** Owner request (2027-01-01): remove the `...` menu on Outpost and Quest rows now that secondary-click handles them, and fix the panel/sidebar resize cursor appearing shifted to the left of the panel border. Relevant specifications: [realm-workspaces specifications](../capabilities/realm-workspaces/specifications.md).
- **Environment:** Darwin 25.6.0 arm64, Bun 1.4.4, Node v26.15.1, Electron 45.5.0 / Vitest 5.1.2 (live desktop window not launched in this session)
- **Date:** 2027-01-01

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | Sidebar Outpost and Quest tree rows draw no `⋯` overflow menu button while preserving fold and row press actions | Owner request, diff | proven |
| C2 | Non-touch web `ChannelQuests` rows draw no `⋯` menu button while secondary-click runs quest actions, and touch/native screens keep the row menu button | Owner request, `requirements.md` | proven |
| C3 | Context-menu keyboard helpers recognize `ContextMenu` and `Shift+F10` and fall back to element bounds when `(0, 0)` is reported | `realm-workspaces/specifications.md` (SPEC-2) | proven |
| C4 | `edgeResizerStripOf` spans every configured Islands gap (`4, 6, 8, 10, 14, 20`) plus a 4 px overhang on both adjacent borders on both `"end"` and `"start"` edges, and centers an 8 px strip when `gap = 0` | Owner request, diff | proven |
| C5 | Rendered `EdgeResizer`, `DockedSidebarResizer`, and `Stage` wire the active layout gap (`0` in Flat, `frame.gap` in Islands) into the separator's `left` and `width` styles | Owner request, diff (SPEC-4) | proven |
| C6 | In a live desktop window, hovering/dragging the sidebar and side-panel seams feels aligned across Islands gaps and Flat layout, scrollbars stay usable, and right-click / `Shift+F10` menus open cleanly on Outpost and Quest rows | Owner request | awaiting human judgment |

## Evidence

### C1: Sidebar Outpost and Quest tree rows draw no `⋯` overflow menu button

- **Check:** `bun run test apps/app/test/shell/realmSidebar.test.ts apps/app/test/shell/treeRow.test.ts`
- **Shown able to fail:** Before-and-after on starting commit `1362bfa7` in an isolated worktree (`.worktrees/verify-before-after`): `realmSidebar.test.ts > leaves inline action menu buttons off Outpost rows` failed (exit 1) because `OutpostHeadingRow` rendered `aria-label="Outlore actions"` and `⋯`.
- **Result:** Passed on end state (2 files, 15 tests, exit 0).
- **Reproduced:** Fresh-context subagent (`572642b7`): matched (exit 0, 2 files, 15 tests).

### C2: Non-touch web `ChannelQuests` rows draw no `⋯` menu button while secondary-click and touch keep working

- **Check:** `bun run test apps/app/test/shell/channelQuests.test.ts`
- **Shown able to fail:** Before-and-after on starting commit `1362bfa7` in `.worktrees/verify-before-after`: `channelQuests.test.ts > leaves the row's own menu button off non-touch screens` failed (exit 1) because `ChannelQuests` rendered `"Actions for Quest apple"` and `"Actions for Quest pear"` on non-touch screens.
- **Result:** Passed on end state (1 file, 11 tests, exit 0).
- **Reproduced:** Fresh-context subagent (`572642b7`): matched (exit 0, 1 file, 11 tests).

### C3: Context-menu keyboard helpers recognize `ContextMenu` and `Shift+F10` and anchor `(0, 0)` to element bounds

- **Check:** `bun run test apps/app/test/ui/contextMenuRules.test.ts`
- **Shown able to fail:** Mutation in isolated worktree replacing `event.shiftKey && event.key === "F10"` with `false` in `apps/app/src/ui/contextMenuRules.ts`: `recognizes the ContextMenu key and Shift+F10, and ignores other keys` failed (`AssertionError: expected false to be true`, exit 1).
- **Result:** Passed on end state (1 file, 3 tests, exit 0).
- **Reproduced:** Fresh-context subagent (`572642b7`): matched (exit 0, 1 file, 3 tests).

### C4: `edgeResizerStripOf` spans every configured Islands gap and overhangs both borders

- **Check:** `bun run test apps/app/test/shell/edgeResizerRules.test.ts`
- **Shown able to fail:** Mutation in isolated worktree replacing `width: gap + overhang * 2` with `width: overhang * 2` in `apps/app/src/shell/edgeResizerRules.ts`: both `"end"` and `"start"` Islands tests failed (`expected { left: 236, width: 8 } to deeply equal { left: 236, width: 16 }` and `expected { left: -18, width: 8 } to deeply equal { left: -18, width: 22 }`, exit 1).
- **Result:** Passed on end state (1 file, 3 tests, exit 0).
- **Reproduced:** Fresh-context subagent (`572642b7`): matched (exit 0, 1 file, 3 tests).

### C5: Rendered `EdgeResizer`, `DockedSidebarResizer`, and `Stage` apply the active layout gap

- **Check:** `bun run test apps/app/test/shell/edgeResizer.test.ts`
- **Shown able to fail:** Before-and-after on starting commit `1362bfa7` in `.worktrees/verify-before-after`: rendering `Stage` in Islands (`gap: 14`) failed (`AssertionError: expected '-4px' to be '-18px'`, exit 1) because `Stage` did not pass its gap to `EdgeResizer`.
- **Result:** Passed on end state (1 file, 2 tests, exit 0).
- **Reproduced:** Fresh-context subagent (`572642b7`): matched (exit 0, 1 file, 2 tests).

### C6: Live window appearance, hover cursor alignment, scrollbar clearance, and right-click / keyboard interaction

- **Check:** Owner visual and interactive inspection in a running desktop window (`bun run dev`) across Islands (`gap = 8, 14, 20`) and Flat layouts, left/right docked and floating sidebars, and channel/side-panel resizing.
- **Shown able to fail:** Not applicable (requires human judgment in a live window).
- **Result:** Not run in this session.
- **Reproduced:** Not applicable.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Lint and format | `bun run check` | not run | pass (2,403 files, 0 errors, 6 pre-existing warnings, 1 pre-existing info) |
| Typecheck (all 7 workspaces) | `bun run typecheck` | not run | pass (exit 0) |
| Full test suite | `bun run test` | not run | pass (734 passed, 4 skipped / 738 files; 5,768 passed, 28 skipped / 5,796 tests; exit 0) |

## Not proven

- **C6 (awaiting human judgment):** Hover/drag cursor feel across Islands gaps (`8`, `14`, `20`) and Flat layout, scrollbar clearance next to the channel/panel seam, floating overlay edge dragging, and visual row balance without `⋯` buttons need a human look in the live app.

## Reproduce

```sh
bun run check
bun run typecheck
bun run test \
  apps/app/test/shell/realmSidebar.test.ts \
  apps/app/test/shell/treeRow.test.ts \
  apps/app/test/shell/channelQuests.test.ts \
  apps/app/test/ui/contextMenuRules.test.ts \
  apps/app/test/shell/edgeResizerRules.test.ts \
  apps/app/test/shell/edgeResizer.test.ts
```

## New files

- `apps/app/test/shell/edgeResizerRules.test.ts`
- `apps/app/test/shell/edgeResizer.test.ts`
- `apps/app/test/ui/contextMenuRules.test.ts`
- `documentation/verification/2027-01-01-sidebar-menus-and-resize-cursor.md`
