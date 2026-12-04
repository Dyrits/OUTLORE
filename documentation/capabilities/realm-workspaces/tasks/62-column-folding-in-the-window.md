# 62 · Fold buttons and notches in the columns

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Added for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 07, 61.
Do not run at the same time as: 06-09, 63 (same host).

## Outcome

With the switch on: each column has a Fold button while two or more show; a folded or given-way column comes back from its notch; the notches on the right edge open the quest list, the errand list or a new quest; folds survive a restart.

## Source

- Specification, Folding and notches: Fold and notches; Narrow windows; What is remembered.
- Specification lines 87, 92.
- Blueprint, Batch 1, **Column host**, **Column notches**, **States**.
- Behavior it comes from: `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneHost.tsx` (how each slot draws its notches and padding in Islands and Flat) and `threadSlot.tsx` (Fold in a header).

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read. Folding is its last section, [Folding and notches](../specifications.md#folding-and-notches).

## Read and change

- Change `shell/columns/columnHost.tsx`; if it would pass 256 lines, put the slot with its notches in `columns/columnSlot.tsx`.
- Reuse: `columns/columnNotches.ts`, `columns/columnState.ts`, `shell/paneStrip.tsx` (`PaneNotches`), `ui/questHeaderButtons.tsx` (`FoldPaneButton`), `shell/useStartQuest.ts` and `QuestStartFailure` of `shell/channelPane.tsx`.
- Test: `apps/app/test/shell/columnHost.test.ts`.

## Decisions already taken

- While two or more columns are shown: pass `onFold` to the quest and errand columns, and put `FoldPaneButton` labelled `Fold the channel` in the channel's `chrome`. With one shown, none.
- Fold applies `foldedColumn`. A notch's `onReveal(kind)` applies `revealedColumn`.
- `onQuestList`: apply `revealedColumn("quest")` and show the quest panel on its list (no open quest). `onErrandList`: apply `revealedColumn("errand")` and show the errand panel on its list (no open errand). The channel's own button and the errand button bring a panel back with what it had open.
- `onNewQuest`: start a quest as the channel does (`useStartQuest`) and open it; a failure shows in the channel (`QuestStartFailure`).
- The notches come only from `columnNotchesOf` with the plan's `columns` and `away`; the host adds none of its own.
- A folded column stays mounted out of sight (task 06) and its conversation is not marked read.
- Folds are saved with the Outpost's view (task 07 already saves the whole state).

## Do not touch

- `columnPlan.ts`, `columnState.ts` and `columnNotches.ts` rules; the old pane host.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`
- Tests (mounted window, or the pure module the host uses if the fixtures cannot mount it): fold the channel and press its notch: the typed draft is still there; fold the quest with the errand shown: the quest notch stands before the errand and brings it back; with the errand closed, `Errands` on the quest opens the errand list; `Quests` on the channel opens the quest list; one column shown has no Fold.

On the live development app:

- Switch on (task 06). Fold and bring back each column, in Islands and Flat; press `New quest` on the channel's edge; below 1170 px go from an open errand back to the quest by its notch; restart: folds as left.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
