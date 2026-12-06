# 03 · The list used by the panels: search, filter, foldable status groups

Status: **Approved by the owner on 2026-12-04 (CHG-0954).**
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: None
Do not run at the same time as: None (new folder).

## Outcome

A reusable list component shows rows grouped by status with a count, folding, a search field and a filter button to show or hide statuses; rows show title, latest news and age, and no status dot. It is not mounted yet.

## Source

- Specification lines 69, 94, 143.
- Specification of mission-tracking, line 80 area: urgency order.
- Blueprint, Batch 1, **Panel list**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/shell/panelList/statusGroups.ts`, `statusChoices.ts`, `panelList.tsx`, `index.ts`.
- Create `apps/app/test/shell/panelList.test.ts`.
- Read: `apps/app/src/foundation/theme.ts` (`stateLabels`), `apps/app/src/conversation/replyLineLabels.ts` (`oneLineOf`), `apps/app/src/shell/questRecency.ts`, `apps/app/src/ui/foldChevron.tsx`, `apps/app/src/foundation/deviceStorage.ts`.

## Decisions already taken

- Row type: `{id: string; title: string; status: MissionState; news: string | null; at: number; context?: string}` (`context` is a second small label, such as the quest of an errand).
- Group order: Failed, Attention, Resting, Underway, Waiting, Stopped, Fresh, Fulfilled, Archived. Inside a group the latest `at` first.
- `statusGroupsOf(rows, {shownStatuses, foldedStatuses, search})`: empty groups are left out; search matches the title, case ignored; while searching, folded groups show their matches.
- Defaults: every status shown except Archived; Fulfilled folded.
- Choices are stored per list under `outlore:panel-list-1` for list names `"sidebar"`, `"quests"`, `"errands"`.
- News: the first line of the given text cut to 90 characters.
- Empty states, exact words: no row at all -> the caller's `emptyText`; search with no match -> `Nothing matches your search.` with a Clear button; every present status hidden -> `Every status here is hidden.` with a button opening the filter.
- Group headings are buttons with `aria-expanded`; the filter button and search field have accessibility labels; no status dot on rows.
- Component props: `{listName, rows, onOpen(id), selectedId, emptyText, header?: ReactNode, onShownChange?(statuses)}` (the last lets a caller fetch Archived rows only when shown).

## Do not touch

- Existing lists (`shell/channelQuests.tsx`, the sidebar).

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/panelList.test.ts`
- `bunx biome check apps/app/src/shell/panelList apps/app/test/shell/panelList.test.ts`
- Tests cover the pure grouping, defaults, hidden and folded statuses, search, storage per list, and a static render (see how `apps/app/test/shell/realmSidebar.test.ts` renders) showing headings with counts and no status dot.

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
