# 60 · Column state: what folding, closing, bringing back and expanding do

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Added for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: Task 01.
Do not run at the same time as: None (new files only).

## Outcome

Tested pure functions turn the columns' state into the next state for each gesture. Nothing on screen changes yet.

## Source

- Specification, Folding and notches: Fold and notches, With the panel buttons and with opening, Expand and widths.
- Blueprint, Batch 1, **Column state**.
- Behavior it comes from: `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneSession.ts` and `foldedPane`, `revealedPane`, `unfoldedPane` in `paneChain.ts` of the same tag.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read. Folding is its last section, [Folding and notches](../specifications.md#folding-and-notches).

## Read and change

- Create `apps/app/src/shell/columns/columnState.ts` and `apps/app/test/shell/columnState.test.ts`.
- Import `ColumnKind`, `PanelKind`, `FoldableColumn` and `presentColumnsOf` from `columnPlan.ts` (task 01).

## Decisions already taken

- `ColumnState = {isQuestPanelShown: boolean; isErrandPanelOpen: boolean; foldedColumns: ReadonlyArray<FoldableColumn>; lastPanel: PanelKind; expanded: ColumnKind | null}`. `initialColumnState = {isQuestPanelShown: true, isErrandPanelOpen: false, foldedColumns: [], lastPanel: "quest", expanded: null}`.
- `settledColumns(state)`, exported and applied to every result below: if every present column is folded, the last present one leaves `foldedColumns`; if `expanded` is not present or is folded, it becomes null.
- `revealedColumn(state, kind)` (a notch, a Show button, opening a quest or an errand, or anything that points at the channel — an Inbox or Chronicle row, a quest's answer, a forwarded link; task 07): `kind` leaves `foldedColumns`; `expanded` null. `quest`: also `isQuestPanelShown` true and `lastPanel` quest. `errand`: also `isQuestPanelShown` true, `isErrandPanelOpen` true and `lastPanel` errand; a folded quest stays folded. `channel`: nothing else.
- `closedColumn(state, panel)` (close or hide): `expanded` null. `quest`: `isQuestPanelShown` false and `quest` leaves `foldedColumns`; `isErrandPanelOpen` is untouched. `errand`: `isErrandPanelOpen` false and `lastPanel` quest.
- `foldedColumn(state, kind)`: `errand` returns `closedColumn(state, "errand")`. Otherwise `kind` is added to `foldedColumns` once, and `expanded` is null.
- `expandedColumn(state, kind)`: `expanded` = `kind`; for a panel, `lastPanel` = `kind`. Folds are untouched. `unexpandedColumns(state)`: `expanded` null.
- `toggledColumn(state, panel, isShown)`: `closedColumn` when `isShown`, else `revealedColumn`. `isShown` is whether the column is in the plan's `columns`.

## Do not touch

- `columnPlan.ts`, any component, `shell/arrangement/`.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/columnState.test.ts`
- `bunx biome check apps/app/src/shell/columns apps/app/test/shell/columnState.test.ts`
- Exact cases (start from `initialColumnState` unless said):
  1. Quest panel closed, `revealedColumn(errand)`: both panels on, `lastPanel` errand.
  2. Quest folded, `revealedColumn(errand)`: quest still folded.
  3. Channel folded, errand panel open, `closedColumn(quest)`: nothing folded, quest panel closed, errand panel still open.
  4. Errand open: `foldedColumn(errand)` equals `closedColumn(errand)`.
  5. Channel and quest folded, errand open, `closedColumn(errand)`: only the channel stays folded.
  6. Quest folded, errand closed, `foldedColumn(channel)`: channel folded, quest not.
  7. Errand open, `foldedColumn(quest)`: quest folded, errand still open.
  8. `expandedColumn(errand)` on an open errand sets `lastPanel` errand; each of reveal, close, fold and `unexpandedColumns` then clears `expanded`.
  9. Channel folded, `revealedColumn(channel)`: nothing folded, `lastPanel` unchanged.
  10. `toggledColumn(errand, true)` closes; `toggledColumn(errand, false)` brings back.

On the live development app:

- Nothing to look at.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
