# 14 · Reply stays on channel messages only (wide window)

Status: **Approved by the owner on 2026-12-04 (CHG-0954).**
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: None
Do not run at the same time as: 33 and 38 (`conversation/threadPane.tsx`).

## Outcome

In the wide window a message of a quest or errand has no Reply; Comment stays. A channel message's Reply shows on hover, on keyboard focus and always on touch.

## Source

- Specification line 98.
- Blueprint, Batch 1, **Removed**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change `apps/app/src/conversation/threadPane.tsx` (around line 88: `canReply` must also be false when `useHasSidebar()` from `foundation/shellContext` is true).
- Change `conversation/commentable.web.tsx` (`Commentable`): hover and focus already show the actions (`MessageHoverProvider`); where the device cannot hover (`window.matchMedia("(hover: none)").matches`) they must stay shown, blur and mouse leave included. Put that decision in a `.ts` function with a test.
- Channel Reply itself is in `conversation/chroniclerChat.tsx`: leave its action.

## Decisions already taken

- The narrow window and phone keep Reply in quests.
- The service keeps accepting `ReplyToMessage` for quests.

## Do not touch

- The channel Reply's behaviour; Comment.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/conversation`
- `bunx biome check apps/app/src/conversation`

On the live development app:

- Wide window: hover a quest message: Copy and Comment, no Reply; hover a channel message: Reply; Tab to it: Reply visible.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
