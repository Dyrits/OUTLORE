# 31 · Show a quest's answer with its header, and the per-quest switch

Status: **Proposed, awaiting the owner's approval.**
Batch 3a of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 09, 29.
Do not run at the same time as: 33, 36 (conversation entries).

## Outcome

In a channel a quest's answer looks like a normal AI message under a small header naming the quest (and what it answers after a follow-up); the quest menu has `Send answers to the Outpost`.

## Source

- Specification line 97.
- Blueprint Batch 3, **Quest answers**, **Switch**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/conversation/questAnswerHeader.tsx`, a rules file and test.
- Change `conversation/conversationEntries.tsx` / `messageBubble.tsx` (a message with `questAnswer` draws as an agent reply) and the quest menu (`conversation/threadActions.tsx`).

## Decisions already taken

- Header: `From <quest title>`, plus ` · answers "<excerpt>"` for a follow-up. The title opens the quest; the excerpt opens the quest at that message.
- Full text, formatted as any reply. The menu item carries a check mark, on by default, and sends `SetQuestAnswers`.

## Do not touch

- How message text is formatted.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/conversation`
- `bunx biome check apps/app/src/conversation`

On the live development app:

- Ask a quest something; see the header; follow up inside the quest; switch off and ask again.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
