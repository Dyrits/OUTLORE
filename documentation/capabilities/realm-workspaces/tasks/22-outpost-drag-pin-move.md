# 22 · Pin and reorder Outposts; drag a quest to another Outpost

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 21.
Do not run at the same time as: 26.

## Outcome

In the Outposts view an Outpost can be pinned and dragged into order, and a quest dragged onto another Outpost moves after a confirmation; menus do the same without a mouse.

## Source

- Specification lines 66, 86, 147.
- Blueprint Batch 2, **Outposts view**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change `shell/realmSidebar/outpostTree*.ts(x)`; create `shell/questDrag.tsx`, `questDrag.web.tsx`, `questDragTypes.ts` from `git show 0.2.15-Pre-Alpha:apps/app/src/shell/<same name>`.
- Reuse `ui/sortable.web.tsx`, `shell/realmSidebar/outpostPinRules.ts` (`PinOutpost`), requests `ReorderOutposts {workspaceIds}` and `MoveQuest`, and the existing move confirmation (`GIT_CONFIG_VALUE_0= git grep -n MoveQuest -- apps/app/src`).

## Decisions already taken

- Dragging reorders within the pinned group or within the unpinned group only.
- Dropping a quest opens the confirmation; the host's refusal (a thread at work) is shown in its words; the Borderlands accepts drops.
- Outpost menu: Pin or Unpin, Move up, Move down. Quest menu: Move to (Outposts and the Borderlands).

## Do not touch

- Quest pins (removed).

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell`

On the live development app:

- After task 26: drag, pin, move a quest, try moving a running quest.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
