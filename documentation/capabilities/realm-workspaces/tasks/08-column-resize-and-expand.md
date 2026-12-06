# 08 · Resize columns and expand one to the room of them all

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Revised for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 62.
Do not run at the same time as: 06, 07, 09, 62, 63.

## Outcome

With the switch on: column edges drag (widths remembered, with Equal widths), and a column expands to the room of all the columns and comes back.

## Source

- Specification lines 84 (rules of 0.2.15), 95, 105.
- Specification, Folding and notches: Expand and widths.
- Blueprint, Batch 1, **Column host**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read. Folding is its last section, [Folding and notches](../specifications.md#folding-and-notches).

## Read and change

- Create `shell/columns/columnShares.ts` and `columns/columnResizer.tsx`, test `apps/app/test/shell/columnShares.test.ts`; change `columnHost.tsx` and `ui/questHeaderButtons.tsx` (a `ShrinkPaneButton`, and an optional `label` on `ExpandPaneButton`, default `Expand pane`).
- Reuse: `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneResizer.tsx` (copy as the resizer; `ui/pointer.ts` gives the cursor), `sharesOf` and `resizedWeights` from `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneChain.ts`, and the `Equal widths` button (`PaneButton`) as `paneHost.tsx` places it today.

## Decisions already taken

- Shares are weights per column kind, one list for the device under `outlore:column-shares-1`. They replace the plan's equal widths over the same total; no shown column goes below 380 px.
- Only shown columns count. A drag stores the pixel width of each shown column and drops the others; a column with no stored weight takes the mean of the stored ones.
- A resizer stands between each two neighbouring shown columns. `Equal widths` shows while two or more columns do and forgets the weights; folds stay.
- Expand: while two or more columns show, pass `onExpand` to the quest and errand columns, with `ExpandPaneButton` labelled `Expand the quest` and `Expand the errand`, and put `ExpandPaneButton` labelled `Expand the channel` before Fold in the channel's `chrome`. It applies `expandedColumn`. The expanded column is alone, so it has no Expand or Fold: **Shrink** stands in their place, the new `ShrinkPaneButton` (two inward arrows) labelled `Shrink the quest`, `Shrink the errand` or `Shrink the channel`, which applies `unexpandedColumns`; its panel's close button stays. Of the other columns, the ones before it become its left notches and the ones after it have none (task 62). The sidebar is not touched.
- Expand ends by Shrink, a notch, a Show button, opening a quest or errand (all `revealedColumn`), or switching Outpost; so does Escape (`unexpandedColumns`), which is new — 0.2.15-Pre-Alpha has no Escape for panes — and agreed in CHG-0957; its listener is task 63's. Expand is not saved.

## Do not touch

- `columnPlan.ts` rules (change only to accept weights); keyboard order and focus (task 63).

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/columnShares.test.ts apps/app/test/shell/columnPlan.test.ts apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`
- Tests: weights channel 600 and quest 400 with the errand shown give the errand the mean, 500, before scaling to the room; no result under 380; a drag past the limit stops at 380; folding keeps the weights; Equal widths forgets them; expand then press a notch returns the same folds as before; Shrink ends an Expand and is drawn only in an expanded column, in place of Expand and Fold.

On the live development app:

- Switch on. Drag edges, press Equal widths; expand each column, leave by Shrink, by a notch and by Escape; restart: widths as left, nothing expanded.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
