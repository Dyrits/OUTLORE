# 25 · Chronicle history under the Archive; Chronicler under the Workshop menu

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: None
Do not run at the same time as: 24, 26.

## Outcome

The Archive page has a History tab with the routine events, and the Workshop menu opens the global Chronicler conversation, with a dot when it waits on the owner.

## Source

- Specification lines 61, 70.
- Blueprint Batch 2, **Inbox**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change `apps/app/src/shell/archivePage.tsx`, `shell/realmSidebar/workshopMenu.tsx`, `shell/useWorkshopMenu.ts`.
- Reuse `shell/chronicleActivity.tsx` and `chronicleFeed.ts` (the History part) and `conversation/chroniclerChat.tsx`.

## Decisions already taken

- History = the routine entries of `ReadChronicle {realmId}`: Outpost opened, Quest started, Finished, Archived, Moved.
- Menu entry `Chronicler`. Its dot: an open question of the global Chronicler thread (`ListOpenQuestions`).

## Do not touch

- The Chronicle place and the phone.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell`

On the live development app:

- Archive shows a History tab; Workshop menu, Chronicler opens the conversation.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
