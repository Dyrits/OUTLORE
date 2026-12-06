# 13 · Delete the split panes and their saved layouts

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Revised for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 10, 11, 12.
Do not run at the same time as: Everything under `apps/app/src/shell`; run alone.

## Outcome

The split pane code is gone, old saved layouts are deleted from the device at start (recent quests carried over), and the app behaves as after task 12. Fold and the notches of the columns are untouched.

## Source

- Specification lines 84, 142, 171.
- Specification, [Folding and notches](../specifications.md#folding-and-notches).
- Blueprint, Batch 1, **Removed**, **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Keep, because the columns use them (CHG-0953): `shell/paneStrip.tsx`, `shell/paneNotches.ts`, `shell/notchMarks.tsx`, `ui/questHeaderButtons.tsx` (`ExpandPaneButton`, `FoldPaneButton`, `ShrinkPaneButton` of task 08) and everything in `shell/columns/`.
- `shell/columns/childStatus.ts` was moved out of `arrangement/` by task 61: if `arrangement/childNotches.ts` still exists, stop and report.
- Delete `shell/arrangement/`, `shell/paneHost.tsx`, `paneHostProps.ts` (move to `columns/` what `ColumnHost` still types from it), `paneHostRules.ts`, `paneTreeHost.tsx`, `paneDrag.tsx`, `paneDrag.web.tsx`, `paneDragTypes.ts`, `paneMoves.ts`, `paneMarks.ts`, `paneChrome.tsx` (the old header menu with split, drag and pin; it holds no notch), `questPanes.tsx`, `threadSlot.tsx`, `useQuestPanes.ts`, `usePaneOpening.ts`, `usePaneCommands.ts`, `usePaneRequests.ts`, `paneRequests.ts`, `usePaneAsks.ts`, `usePaneNotice.tsx`, `useStableActions.ts`, `useListRequest.ts`, and their tests. `errandStarter.tsx` and `ui/conversationDrag*` stay: `phoneErrandStarter.tsx` imports the first, `conversation/replyLine.tsx` and `shell/questListRows.tsx` the second (`shell/realmSidebar/outpostFlyout.tsx` too, until task 26 deletes it). Keep any other of these still imported by a file that stays, and say which.
- `shell/location.ts`, `windowView.ts`, `useAppNavigation.ts`, `appScreen.tsx`: remove `pendingPaneSplit`, `reopenPaneCount`, events `paneSplitHandled` and `reopenPane`, `shouldSplitPane`, `openThreadInSplit`, `reopenClosedPane`; fix `location.test.ts`.
- Create `shell/importArrangementRecents.ts` + test: reads the stored value `outlore:arrangements-1` (JSON `{version, hosts: {hostKey: {questId: {openedAt?, updatedAt?}}}}`), records each host's quests oldest first with `recordRecentQuest`, removes that key and `outlore:pane-weights-2`; call it once at app start.

## Decisions already taken

- `narrowAppScreen.tsx` keeps `phoneErrandStarter`.
- A damaged old record is simply removed. Saved folds of the old layouts are not carried over.

## Do not touch

- `shell/columns/` behaviour.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check .`
- `GIT_CONFIG_VALUE_0= git grep -n "arrangement/\|from \"./arrangement\"\|splitDown\|pendingPaneSplit\|reopenPaneCount" -- apps` prints nothing.

On the live development app:

- Wide and narrow window: open quests, errands, Quick open; fold a column and bring it back; no console error at start.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
