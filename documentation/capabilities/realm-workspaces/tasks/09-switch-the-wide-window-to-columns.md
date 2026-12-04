# 09 · Make the columns the wide window; retire the Quests and Errands tabs and the errand starter there

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Revised for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 63.
Do not run at the same time as: 06-08, 10-13, 15, 62, 63, and anything under `apps/app/src/shell`.

## Outcome

Every wide window shows the three columns with no switch. The channel has no Quests tab and a quest no Errands tab; no button or notch creates an errand; Fold and the notches work as in tasks 62 and 08; a first start shows the Borderlands channel.

## Source

- Specification lines 84, 93, 97, 109-112.
- Blueprint, Batch 1, **Navigation**, **Removed**, **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change `shell/appScreen.tsx` (always `ColumnHost` when `useHasSidebar()`; on the wide window, place `Home` with no open quest renders the columns on the last Outpost's channel, else the Borderlands), `shell/channelPane.tsx` (leave `Quests` out of `PaneTabs` names when `onBack` is undefined, and never start on it there), `shell/wideShell.tsx`, delete `columns/columnsPreview.ts`.
- Change `apps/desktop/scripts/check-package.ts` (around line 64): require the lower-case texts `borderlands` and `outposts` instead of `start a new quest` and `outposts`.
- Read `shell/useAppNavigation.ts`, `shell/location.ts` (`initialLocation`), `shell/shell.tsx` (`sidebarBreakpoint = 820`).

## Decisions already taken

- Wide means width >= 820. The narrow window and phone keep their tabs, Home logic and errand starter.
- The last Outpost is remembered per host and Realm under device key `outlore:last-outpost-1`.
- Do not delete the split code here (task 13); stop mounting it.

## Do not touch

- Narrow screens (`shell/narrow*`, `shell/phone*`).

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check apps/app apps/desktop/scripts`

On the live development app:

- Wide window: three columns, no Quests tab, no Errands tab, no New errand button or notch; fold the channel, switch quests (it stays folded), bring it back from its notch; first start on the Borderlands. Narrow the window under 820 px: the old narrow view with its tabs.
- `bun run package` runs the launch check: it needs approval to run outside the sandbox; if you cannot run it, say so.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
