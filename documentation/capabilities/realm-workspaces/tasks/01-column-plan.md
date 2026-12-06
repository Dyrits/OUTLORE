# 01 · Column plan: which columns and sidebar each window width shows

Status: **Approved by the owner on 2026-12-04 (CHG-0954)**; revised for pane folding the same day, as that approval asked (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: None
Do not run at the same time as: None (new files only).

## Outcome

A tested pure function says, for any window width of 820 px or more and any choice of panels, folds and expand, whether the sidebar is docked, which columns show, how wide each is, what gap separates them and which columns are away (to be drawn as notches later). Nothing on screen changes yet.

## Source

- Specification lines 103-112 (width table: a column is at least 380 px).
- Specification, Folding and notches: Narrow windows, Expand and widths, and "At least one column is always shown".
- Blueprint, Batch 1, **Column plan** and **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read. Folding is its last section, [Folding and notches](../specifications.md#folding-and-notches).

## Read and change

- Create `apps/app/src/shell/columns/columnPlan.ts` and `apps/app/src/shell/columns/index.ts` (exports only what other folders use).
- Create `apps/app/test/shell/columnPlan.test.ts`.
- Read for style: `apps/app/src/foundation/islandsRules.ts` (gaps 4 to 20; Flat layout means gap 0). Behavior it comes from: `layoutOf` in `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneChain.ts` (a folded pane takes no room; resizing itself is task 08).

## Decisions already taken

- Types, exported: `ColumnKind = "channel" | "quest" | "errand"`, `PanelKind = "quest" | "errand"`, `FoldableColumn = "channel" | "quest"`. The errand column is never listed as folded: folding it closes it (task 60).
- Constants, exported: `narrowBelow = 820`, `tripleFrom = 1170`, `dockFrom = 1400`, `minColumnWidth = 380`, `minDockedSidebarWidth = 240`, `minGap = 4`.
- Input: `{windowWidth, sidebarWidth /* the owner's chosen width */, isSidebarShownDocked /* false when the owner hid it or chose the overlay */, islandGap /* 0 in Flat */, isQuestPanelShown, isErrandPanelOpen, foldedColumns: ReadonlyArray<FoldableColumn>, lastPanel: PanelKind, expanded: ColumnKind | null}`. Output: `{sidebar: "docked" | "tucked", sidebarWidth /* 0 when tucked */, gap, columns: {kind: ColumnKind, width}[], away: ColumnKind[]}`. The caller never asks below 820.
- `presentColumnsOf({isQuestPanelShown, isErrandPanelOpen})`, exported: `channel`; `quest` if `isQuestPanelShown`; `errand` if `isQuestPanelShown && isErrandPanelOpen`. Always in that order.
- Unfolded columns: the present ones not in `foldedColumns`. If none is left, the last present column.
- Room: `slots` = 3 from 1170 px, else 2 (it does not depend on how many columns show). If there are more unfolded columns than slots, drop the quest or errand column that is not `lastPanel`. The channel is never dropped for room.
- Expand: if `expanded` is not null and present, the only column shown is `expanded`; otherwise `expanded` is ignored. Expanding changes neither the sidebar nor `slots`.
- `away` = the present columns not shown, in order. A column that is not present is in neither list.
- Sidebar docked iff `windowWidth >= 1400` and `isSidebarShownDocked`. Docked width = `max(240, min(sidebarWidth, windowWidth - slots * 380 - 5 * (islandGap === 0 ? 0 : 4)))`.
- Gap: 0 if `islandGap` is 0; else `max(4, min(islandGap, floor((windowWidth - dockedWidth - slots * 380) / (slots + 1 + (docked ? 1 : 0)))))`.
- Chrome count = `columns shown + 1`, plus 1 when docked. Column widths share `windowWidth - dockedWidth - gap * chromeCount` equally, floored; the last column takes the remainder.

## Do not touch

- `shell/arrangement/`, `shell/paneHost.tsx` and any component. No UI in this task. Which gesture changes the folds is task 60.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/columnPlan.test.ts`
- `bunx biome check apps/app/src/shell/columns apps/app/test/shell/columnPlan.test.ts`
- Exact cases. Unless said: sidebar width 288, `isSidebarShownDocked` true, quest panel shown, errand panel open, nothing folded, `lastPanel` quest, not expanded.

| Window, gap, change | Expected |
| --- | --- |
| 1200, 10 | tucked, gap 10, channel 386, quest 386, errand 388 |
| 1200, 20 | gap 15, 380/380/380 |
| 1400, 10 | docked 240, gap 4, 380/380/380 |
| 1400, 0 | docked 260, 380/380/380 |
| 1440, 10, `isSidebarShownDocked` false | tucked, gap 10, 466/466/468 |
| 1000, 10, `lastPanel` errand | channel 485, errand 485; away quest |
| 1000, 10 | channel 485, quest 485; away errand |
| 820, 20 | 380/380 |
| 1200, 10, folded channel | quest 585, errand 585; away channel |
| 1200, 10, folded quest | channel 585, errand 585; away quest |
| 1000, 10, folded channel | quest 485, errand 485; away channel |
| 1200, 10, folded channel and quest | errand 1180; away channel, quest |
| 1200, 10, folded channel and quest, errand panel closed | quest 1180; away channel |
| 1200, 10, folded channel, quest panel closed | channel 1180; away none |
| 1440, 10, expanded errand | docked 280, gap 4, errand 1148; away channel, quest |
| 1000, 10, expanded channel | tucked, channel 980; away quest, errand |
| 1200, 10, expanded errand, errand panel closed | channel 585, quest 585; away none |

- A loop test over every width 820..2200, gaps 0,4,6,8,10,14,20, sidebar 240..600 step 20, every combination of the flags, folds, `lastPanel` and `expanded`: at least one column; none under 380; widths plus gap times chrome count plus sidebar equal the window width; shown and away together are exactly the present columns.

On the live development app:

- Nothing to look at: no screen changes.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
