# 01 · Column plan: which columns and sidebar each window width shows

Status: **Approved by the owner on 2026-12-04 (CHG-0954), once revised.**
Held: to be revised so that pane notches and Fold stay (CHG-0953) before it is started.
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: None
Do not run at the same time as: None (new files only).

## Outcome

A tested pure function says, for any window width of 820 px or more, whether the sidebar is docked, which columns show, how wide each is and what gap separates them. Nothing on screen changes yet.

## Source

- Specification lines 103-112 (width table: a column is at least 380 px).
- Blueprint, Batch 1, **Column plan** and **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/shell/columns/columnPlan.ts` and `apps/app/src/shell/columns/index.ts` (exports only what other folders use).
- Create `apps/app/test/shell/columnPlan.test.ts`.
- Read for style: `apps/app/src/foundation/islandsRules.ts` (gaps 4 to 20; Flat layout means gap 0). Reuse idea: `sharesOf` in `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneChain.ts` (resizing itself is task 08).

## Decisions already taken

- Constants, exported: `narrowBelow = 820`, `tripleFrom = 1170`, `dockFrom = 1400`, `minColumnWidth = 380`, `minDockedSidebarWidth = 240`, `minGap = 4`.
- Input: `{windowWidth, sidebarWidth /* the owner's chosen width */, isSidebarShownDocked /* false when the owner hid it or chose the overlay */, islandGap /* 0 in Flat */, isQuestPanelShown, isErrandPanelOpen, lastPanel: "quest" | "errand", expanded: "quest" | "errand" | null}`. Output: `{sidebar: "docked" | "tucked", sidebarWidth /* 0 when tucked */, gap, columns: {kind: "channel" | "quest" | "errand", width}[], isErrandOverQuest}`. The caller never asks below 820.
- Wanted columns: channel; quest if `isQuestPanelShown`; errand if `isErrandPanelOpen && isQuestPanelShown`.
- Below 1170 with three wanted: keep the channel and `lastPanel`; keeping the errand sets `isErrandOverQuest`.
- `expanded` not null: sidebar tucked, one column of that kind, width = `windowWidth - 2 * gap`.
- `slots` = 3 from 1170 px, else 2 (it does not depend on how many columns show, so nothing jumps when a panel closes).
- Sidebar docked iff `windowWidth >= 1400` and `isSidebarShownDocked` (and not expanded). Docked width = `max(240, min(sidebarWidth, windowWidth - slots * 380 - 5 * (islandGap === 0 ? 0 : 4)))`.
- Chrome count = `columns drawn + 1`, plus 1 when docked. Gap: 0 if `islandGap` is 0; else `max(4, min(islandGap, floor((windowWidth - dockedWidth - slots * 380) / (slots + 1 + (docked ? 1 : 0)))))`.
- Column widths share `windowWidth - dockedWidth - gap * chromeCount` equally, floored; the last column takes the remainder.

## Do not touch

- `shell/arrangement/`, `shell/paneHost.tsx` and any component. No UI in this task.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/columnPlan.test.ts`
- `bunx biome check apps/app/src/shell/columns apps/app/test/shell/columnPlan.test.ts`
- The tests include these exact cases (all three columns wanted unless said): 1200 px, gap 10 -> tucked, gap 10, widths 386/386/388. 1200, gap 20 -> gap 15, 380/380/380. 1400, gap 10, sidebar 288 -> docked 240, gap 4, 380/380/380. 1400, gap 0, sidebar 288 -> docked 260, 380/380/380. 1440, gap 10, `isSidebarShownDocked` false -> tucked, gap 10, widths 466/466/468. 1000, gap 10, lastPanel errand -> channel and errand, `isErrandOverQuest`, 485/485. 820, gap 20 -> 380/380.
- A loop test over every width 820..2200, gaps 0,4,6,8,10,14,20, sidebar 240..600 step 20, every flag combination: no column under 380; columns plus chrome plus sidebar equal the window width.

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
