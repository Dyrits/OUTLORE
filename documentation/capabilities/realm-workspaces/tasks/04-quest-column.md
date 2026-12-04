# 04 · The quest panel: list of the Outpost's quests, or one quest opened in place

Status: **Proposed, awaiting the owner's approval.**
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 03.
Do not run at the same time as: 05 (both add optional props to `conversation/paneThread.tsx` and `threadPaneHeader.tsx`): do not run together.

## Outcome

A component shows the Outpost's quests grouped by status with a New quest button, and opens one in place with a back arrow, mark Fulfilled, menu, expand and close. It is built and tested but not mounted.

## Source

- Specification lines 88, 95, 96, 97 (New quest at the head of the quest list).
- Blueprint, Batch 1, **Quest column** and **States**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/shell/columns/questColumn.tsx`, `columns/questColumnRows.ts`, test `apps/app/test/shell/questColumn.test.ts`.
- Change `apps/app/src/conversation/paneThread.tsx` and `conversation/threadPaneHeader.tsx`: optional prop `leading?: ReactNode` drawn before the title, and optional prop `isErrandsTabShown?: boolean` (default true) on `PaneThread`.
- Read and reuse: `shell/channelQuests.tsx` (data and `useStartQuest`), `shell/outpostRoster.ts` (`inOutpostOf`), `foundation/queries.ts` (`listedMissions`, `archivedMissions`), `realms/useChannelListing.ts`, `ui/questHeaderButtons.tsx` (`ExpandPaneButton`, `DoneButton`), `foundation/useEnding.ts`.

## Decisions already taken

- Props: `{client, outpostId: WorkspaceId | null, questId: MissionId | null, onOpenQuest(id), onBack(), onClose(), onToggleExpand(), isExpanded, onOpenThread(threadId), onOpenMission(id), tabMemory}`.
- List: quests only (no Rituals), rows `{id, title, status: mission.state, news: mission.lastExchange.reply, at: mission.lastActivityAt}`. Archived rows come from `archivedMissions`, read only while Archived is shown. Header: a `New quest` button; `emptyText` = `No quest here yet.`
- Open quest: `PaneThread` of the quest's top thread with `leading` = a back button labelled `Back to the quest list`, `chrome` = expand and close buttons (`Expand the quest panel`, `Close the quest panel`), `isErrandsTabShown={false}`. Mark Fulfilled and the menu are the header's existing ones. Missives, Quest (or Ritual) and Companions tabs stay.
- Archived quest open: a line `This quest is archived.` with Restore (the existing `ReopenMission` request) above its conversation. Quest that no longer exists: call `onBack()`.
- A Ritual opened here from the channel's Rituals tab works the same.

## Do not touch

- `shell/paneHost.tsx` behaviour: the new props default to today's behaviour. Phone screens.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/questColumn.test.ts apps/app/test/conversation`
- `bunx biome check apps/app/src/shell/columns apps/app/src/conversation apps/app/test/shell/questColumn.test.ts`

On the live development app:

- Nothing new to look at; open any quest on `bun run dev` and check its header and Errands tab are unchanged.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
