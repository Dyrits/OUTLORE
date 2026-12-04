# 06 · Draw the three columns in the wide window, behind a development switch

Status: **Proposed, awaiting the owner's approval.**
Held: to be revised so that pane notches and Fold stay (CHG-0953) before it is started.
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Tasks 01, 02, 04, 05.
Do not run at the same time as: 07, 08, 09 (same host); anything touching `shell/appScreen.tsx`.

## Outcome

With a device switch on, the wide window shows the Outpost's channel, the quest panel and the errand panel side by side; opening or switching quests keeps the channel, and switching errands keeps the quest's conversation. With the switch off the app is as before.

## Source

- Specification lines 87, 92, 142.
- Blueprint, Batch 1, **Column host** and **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/shell/columns/columnHost.tsx`, `columns/columnsPreview.ts` (reads device key `outlore:columns-preview`, on when `"1"`), test `apps/app/test/shell/columnHost.test.ts`.
- Change `apps/app/src/shell/appScreen.tsx`: where it renders `<PaneHost ...>`, render `<ColumnHost ...>` instead when the switch is on.
- Read: `shell/paneHost.tsx` and `paneHostProps.ts` (what the window passes), `shell/useQuestPanes.ts`, `shell/channelPane.tsx`, `conversation/useShownThreadsRead.ts`, `conversation/replyLine.tsx` (`OpenPanes`), `foundation/islands.ts` (`useIslandFrame`), `shell/paneTreeHost.tsx` (how cards are drawn in Islands and Flat).
- Test fixtures: `apps/app/test/fixtures/mountedRealmWindow.ts` and `fakeRealmHost.ts`; if they cannot mount the window, test a pure `columnStateOf` module you extract instead and say so in your report.

## Decisions already taken

- Widths come only from `columnPlanOf` with the window width from `useWindowDimensions`; sidebar placement is left as it is (task 07), and `isSidebarShownDocked` says whether it stands docked now.
- The channel column is `ChannelPane` with the open quest's Outpost; it is never remounted when the quest or errand changes (give it a key from the Outpost only).
- Opening an errand from a reply line in the quest opens the errand panel on it. Opening a quest from the channel opens it in the quest panel.
- Shown conversations are marked read with `useShownThreadsRead` and provided to `OpenPanes`; a parked host (Workshop or Ritual form over it) marks nothing and stays mounted.
- No resizing, expanding or memory yet (tasks 07, 08). Initial state: quest panel shown, errand panel closed.

## Do not touch

- `shell/arrangement/`, the split behaviour with the switch off, the narrow window.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`
- A test shows: text typed in the channel's composer survives switching quests; the quest's composer survives switching errands.

On the live development app:

- Run on throwaway data (see Rules). In the window's developer tools run `localStorage.setItem("outlore:columns-preview","1")` and reload: three columns; switch quests and errands; set it back to `0`: the old panes.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
