# 28 · Record what the owner asked each quest (migration 0087)

Status: **Proposed, awaiting the owner's approval.**
Batch 3a of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Task 17 (migration 0086 must exist first).
Do not run at the same time as: 29, 30, 34 (messaging files). Migration order: after 0086, before 0088.

## Outcome

Every owner message to a quest is recorded as a request not yet answered to its Outpost. Nothing visible changes.

## Source

- Specification line 97 (one message for each thing asked; a switch per quest).
- Blueprint **Migration rules** and Batch 3 **3a** with its data paragraph.
- Decision record 0033.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/questRequestsStore.ts`; add `0087_quest_answers` to `core/channelStoreMigrations.ts` (made by task 17).
- Change `work/messaging.ts` (`insertMessage`, owner messages); check `work/questOrigins.ts`, `work/replies.ts`, `work/suggestionAnswers.ts`, `work/messageProvenance.ts`, `work/queuedMessages.ts` for other ways an owner message reaches or leaves a quest's top thread.
- Read `work/threadKind.ts` (kind `quest`).

## Decisions already taken

- Tables: `quest_requests (message_id TEXT PRIMARY KEY, mission_id TEXT NOT NULL, answered_message_id TEXT)` with an index by mission on unanswered rows; `quest_answers (message_id TEXT PRIMARY KEY, mission_id TEXT NOT NULL, reply_message_id TEXT NOT NULL, answers_message_id TEXT, read_turn_id TEXT)`; column `missions.is_answering_channel INTEGER NOT NULL DEFAULT 1`.
- A request is recorded for an owner message (`sender_kind 'user'`, not conversation-only) in a thread of kind `quest` of an owner quest that is not a Ritual. Not for errands, channels, Companions or Ritual runs.
- A removed queued message removes its request. Deleting a quest deletes its rows of both tables.
- No request is made for messages older than the migration.

## Do not touch

- Delivery and wake behaviour.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service`
- `bunx biome check packages/service`
- New `core/questAnswersMigration.test.ts` and `work/questRequests.test.ts` (each source recorded, each exclusion not).

On the live development app:

- Nothing to see.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
