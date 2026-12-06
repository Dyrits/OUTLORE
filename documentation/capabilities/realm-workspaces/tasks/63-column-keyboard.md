# 63 · Keyboard order and focus in the columns

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Added for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 08.
Do not run at the same time as: 06-09, 62.

## Outcome

With the switch on, the columns and notches work with the keyboard alone: Tab follows the screen, and focus never gets lost when a column opens, folds or closes.

## Source

- Specification, Folding and notches: What is remembered, and the keyboard.
- Blueprint, Batch 1, **Keyboard**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read. Folding is its last section, [Folding and notches](../specifications.md#folding-and-notches).

## Read and change

- Create `shell/columns/columnFocus.ts` (pure) and `apps/app/test/shell/columnFocus.test.ts`; change `columns/columnHost.tsx`, `shell/panelList/panelList.tsx`, `columns/questColumn.tsx` and `columns/errandColumn.tsx` (each takes a named `focus` prop — where the focus in that column starts — set from `columnFocus`), and `shell/paneStrip.tsx` only if a notch cannot receive focus from outside.
- Read: `shell/realmSidebar/useFocusReturn.ts`. Do not reuse `useEscapeKey` or `useEscapeDismissal` (`shell/realmSidebar/useEscapeKey.ts`): they listen in the capture phase and stop propagation, so they would swallow an Escape that a comment field, a menu or the terminal needs.

## Decisions already taken

- Tab order: sidebar, channel, quest, errand; in a column: its left notches, its content, its right notches.
- A panel brought back by a button or notch receives focus.
- After a fold or a close of column X, focus goes to the first of: X's own left notch; the list notch for X on the last shown column (`Quests` for the quest, `Errands` for the errand); the button that shows X (the channel's quest button, the top bar's errand button). Export this as `returnFocusOf(column, notches)`.
- Going back from an open quest or errand to its list focuses the row just left.
- Escape is new — 0.2.15-Pre-Alpha has no Escape handling for panes — and the owner agreed that it only ends Expand (CHG-0957): it does not go back from an open quest or errand to its list, which the back arrow does. The listener sits on the document in the **bubble** phase, not the capture phase, and ignores an Escape that an earlier handler already took (`defaultPrevented`, or a mark it checks), an Escape typed while an input (a composer, a search field) or the terminal has focus, and any menu or dialog open above the columns. Otherwise: if a column is expanded, end expand (`unexpandedColumns`) and move focus to the Expand button of the column that was expanded; else nothing. Shrink (task 08) ends the Expand the same way and moves focus the same way.
- Fold has no shortcut of its own.

## Do not touch

- Column rules (tasks 01, 60, 61).

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`
- Tests: `returnFocusOf` for a folded channel (its notch), a folded quest with the errand shown (its notch), a folded quest with the errand closed (`Quests`), a closed errand (`Errands`), an expanded or single-column case with neither (the button); Escape ends an Expand and leaves an open quest or errand open (it never goes back to a list); an Escape an input has (the listener does nothing), an Escape a menu took first (`defaultPrevented`: nothing), an Escape the terminal uses (nothing), and an unhandled Escape reaching the listener.

On the live development app:

- Switch on. With Tab, Enter and Escape only: open a quest and an errand, fold each column and bring it back, expand, leave by Shrink and by Escape.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
