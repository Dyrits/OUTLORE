# 11 · Quick open: no splits, recents from Outpost views

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: Tasks 02, 09.
Do not run at the same time as: 10 only through `shell/phoneQuickOpen.tsx` (run 10 first).

## Outcome

Quick open no longer offers to open in a split or to reopen a closed pane, and lists recent quests from the new store.

## Source

- Specification lines 75, 76, 79, 86.
- Blueprint, Batch 1, **Removed**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change in `shell/quickOpen/`: `quickOpenActions.ts` (remove `reopen-pane`), `quickOpenRules.ts` (`canReopenPane`), `quickOpenShortcuts.ts` (its shortcut and `quickOpenSplitLabelOf`), `quickOpenKeys.ts` (`openInSplit`), `useQuickOpenKeys.ts` and `quickOpenModal.tsx` (`onOpenInSplit`), `quickOpenSelection.ts` (`splitErrand`, `commandOfSplitEntry`), `index.ts`.
- Change `shell/desktopQuickOpen.tsx` and `desktopQuickOpenRunners.ts`: recents through `listRecentQuestIds` of `shell/outpostViews.ts`, `recordOpened` through `recordRecentQuest`.
- Update tests `apps/app/test/shell/quickOpen*.test.ts` and `desktopQuickOpenRunners.test.ts`; delete only the cases about splitting and reopening.

## Decisions already taken

- Enter opens or switches; Command or Control with Enter behaves as Enter.
- New quest and New quest in an Outpost stay.

## Do not touch

- Ranking rules and the phone sheet's layout.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`

On the live development app:

- Cmd+K: no split hint, no Reopen action; recent quests listed after opening a few.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
