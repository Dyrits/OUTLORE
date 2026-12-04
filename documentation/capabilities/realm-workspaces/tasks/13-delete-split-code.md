# 13 · Delete the split panes and their saved layouts

Status: **Proposed, awaiting the owner's approval.**
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 10, 11, 12. The owner's answer on removing pane notches and Fold (unconfirmed, CHG-0951): if they stay, keep `paneNotches.ts`, `paneStrip.tsx` and the notch parts of `paneChrome.tsx` and report what the columns need instead.
Do not run at the same time as: Everything under `apps/app/src/shell`; run alone.

## Outcome

The split pane code is gone, old saved layouts are deleted from the device at start (recent quests carried over), and the app behaves as after task 12.

## Source

- Specification lines 84, 142, 171.
- Blueprint, Batch 1, **Removed**, **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Delete `shell/arrangement/`, `shell/paneHost.tsx`, `paneHostProps.ts` (move to `columns/` what `ColumnHost` still types from it), `paneTreeHost.tsx`, `paneDrag.tsx`, `paneDrag.web.tsx`, `paneDragTypes.ts`, `paneMoves.ts`, `paneMarks.ts`, `paneStrip.tsx`, `paneChrome.tsx`, `questPanes.tsx`, `threadSlot.tsx`, `usePaneOpening.ts`, `usePaneCommands.ts`, `usePaneRequests.ts`, `paneRequests.ts`, `usePaneAsks.ts`, `usePaneNotice.tsx`, `useStableActions.ts`, `useListRequest.ts`, `errandStarter.tsx`, `ui/conversationDrag*`, and their tests; keep any of these still imported by a file that stays, and say which.
- `shell/paneHostRules.ts`, `paneNotches.ts`, `useQuestPanes.ts`: keep only what is still imported.
- `shell/location.ts`, `windowView.ts`, `useAppNavigation.ts`, `appScreen.tsx`: remove `pendingPaneSplit`, `reopenPaneCount`, events `paneSplitHandled` and `reopenPane`, `shouldSplitPane`, `openThreadInSplit`, `reopenClosedPane`; fix `location.test.ts`.
- Create `shell/importArrangementRecents.ts` + test: reads the stored value `outlore:arrangements-1` (JSON `{version, hosts: {hostKey: {questId: {openedAt?, updatedAt?}}}}`), records each host's quests oldest first with `recordRecentQuest`, removes that key and `outlore:pane-weights-2`; call it once at app start.

## Decisions already taken

- `narrowAppScreen.tsx` keeps `phoneErrandStarter`.
- A damaged old record is simply removed.

## Do not touch

- `shell/columns/` behaviour.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check .`
- `GIT_CONFIG_VALUE_0= git grep -n "arrangement/\|splitDown\|pendingPaneSplit\|reopenPaneCount" -- apps` prints nothing.

On the live development app:

- Wide and narrow window: open quests, errands, Quick open; no console error at start.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
