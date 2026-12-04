# 05 · The errand panel: the open quest's errands, or one opened in place

Status: **Proposed, awaiting the owner's approval.**
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 03.
Do not run at the same time as: 04 (same two conversation files).

## Outcome

A component lists the open quest's errands and Ritual runs by status and opens one in place with a back arrow, mark Fulfilled, menu, expand and close. Switching errands changes only this panel. Built and tested, not mounted.

## Source

- Specification lines 89, 95, 97 (no button makes an errand).
- Blueprint, Batch 1, **Errand column** and **States**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/shell/columns/errandColumn.tsx`, `columns/errandColumnRows.ts`, test `apps/app/test/shell/errandColumn.test.ts`.
- Read and reuse: `conversation/errandRoster.ts` (`childErrandsOf`, `listedErrandsOf`), `conversation/paneThread.tsx`, `conversation/errandHeaderActions.tsx`, `shell/useQuestPanes.ts` (how the quest's threads are read with `ReadMission`).
- If task 04 has landed, use its `leading` prop; otherwise add it exactly as task 04 describes.

## Decisions already taken

- Props: `{client, missionId: MissionId | null, threadId: ThreadId | null, onOpenThread(threadId), onBack(), onClose(), onToggleExpand(), isExpanded, onOpenMission(id)}`.
- Rows: every errand of the quest, older nested ones included, Ritual runs included; asides count as errands; Companion threads never appear. Row: `{id, title, status: thread.shownState, news: thread.lastExchange.reply, at: thread.lastActivityAt}`; archived errands are status Archived.
- Texts: `missionId` null -> `Open a quest to see its errands.`; no errand -> `No errand yet. Ask the quest to start one.`
- No button creates an errand. The errand's composer stays for now (task 38 removes it).
- Open errand: `PaneThread` with `leading` back button `Back to the errand list`, chrome expand and close (`Expand the errand panel`, `Close the errand panel`).
- Errand that no longer exists: call `onBack()`.

## Do not touch

- `shell/errandStarter.tsx` and `phoneErrandStarter.tsx`.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/errandColumn.test.ts`
- `bunx biome check apps/app/src/shell/columns apps/app/test/shell/errandColumn.test.ts`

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
