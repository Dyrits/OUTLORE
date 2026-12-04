# 38 · Errands are read-only in the wide window

Status: **Proposed, awaiting the owner's approval.**
Batch 3c of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 09, 37.
Do not run at the same time as: 33, 42 (`threadPane.tsx`).

## Outcome

A wide-window errand has no message box; Stop, Retry, settings, ending actions and request cards remain; a comment on its message goes to the quest's message box.

## Source

- Specification line 99.
- Blueprint Batch 3, **3c**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change `apps/app/src/conversation/threadPane.tsx`, `threadPaneComposer.tsx`, `useComments.ts` / `commentable.web.tsx`, `shell/columns/errandColumn.tsx`; the rules in a `.ts` file with tests.
- Check `conversation/errandHeaderActions.tsx`, `unstartedErrandWarning.tsx`, `terminalFolder.ts`.

## Decisions already taken

- Read-only when the window is wide and the thread is an errand or Ritual run and not an aside. Asides keep their box (unconfirmed default).
- Kept: Stop (shown where the box was), Retry, Handover, Companions tab, mark Fulfilled, archive, delete, request cards, Run on a code block (the terminal opens; sending its transcript to the errand is not offered).
- Comment on an errand message adds the quote to the quest's message box and focuses it.
- An errand with no message at all: `This errand never started.` with Delete.
- The service is unchanged; the narrow window and phone keep the box.

## Do not touch

- Service code.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/conversation apps/app/test/shell`
- `bunx biome check apps/app/src`

On the live development app:

- A running errand: no box, Stop works; comment on a message; narrow the window: the box returns.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
