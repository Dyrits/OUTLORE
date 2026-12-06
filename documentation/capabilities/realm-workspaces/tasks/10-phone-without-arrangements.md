# 10 · Phone: remember the open errand without Arrangements; remove the panes sheet

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 02, 09.
Do not run at the same time as: 11, 12 (shared `shell/narrowShell.tsx`, `sideMenu.tsx`).

## Outcome

On the phone and narrow window a quest reopens on the errand last shown, Quick open lists recent quests, and the sheet that listed a quest's panes is gone. Nothing else on the phone changes.

## Source

- Specification lines 124, 127.
- Blueprint, Batch 1, **Outpost views**, **Removed**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `shell/usePhoneViews.ts` and `apps/app/test/shell/usePhoneViews.test.ts`.
- Change `shell/narrowShell.tsx` (replace `usePhonePanes`, `PhonePanesSheet`, and `listRecentQuestIds` from `./arrangement` with `./outpostViews`), `shell/phoneQuickOpen.tsx` (same recents), `shell/usePhoneBack.ts` and `shell/phoneShell.ts` (drop the sheet's `closeSheet` / `isSheetOpen` Back layer).
- Delete `shell/usePhonePanes.ts`, `shell/phonePanesRules.ts`, `shell/phonePanesSheet.tsx`, `apps/app/test/shell/usePhonePanes.test.ts`, `phonePanesRules.test.ts`.

## Decisions already taken

- When a quest opens with no thread chosen, open `errandByQuest[questId]` of its Outpost's view if the quest still lists it; record the shown thread as it changes; the quest itself removes the entry.
- A chosen thread (a link, Quick open) is never replaced.

## Do not touch

- The phone's bar, side menu layout, Chronicle, Android Back order apart from the removed layer.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell apps/app/test/phone`
- `bunx biome check apps/app/src/shell apps/app/test/shell`

On the live development app:

- Window narrower than 820 px: open a quest, an errand, leave, reopen: same errand; Back works from errand to quest to channel; Quick open (search button) lists recents.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
