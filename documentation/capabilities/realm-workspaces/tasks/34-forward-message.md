# 34 · The Outpost conversation forwards the owner's message to a quest (migration 0088)

Status: **Proposed, awaiting the owner's approval.**
Batch 3b of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Tasks 18, 29.
Do not run at the same time as: 35, 49. Migration order: after 0087, before 0089.

## Outcome

The channel's AI can hand the owner's own message, text and files unchanged, to one existing quest; the quest treats it as the owner's; the AI cannot alter a word.

## Source

- Specification line 101.
- Blueprint Batch 3, **3b**.
- Decision record 0033.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/forwarding.ts`, `forwardToolDefinitions.ts`; add `0088_forwards` to `core/channelStoreMigrations.ts`.
- Register the tool in `work/threadTools.ts` and `threadToolHandlers.ts`; restrict it to kind `channel` in `work/threadKind.ts`; instructions in `packages/service/src/harness/instructions.ts` (`guildmasterInstructionsOf`, channel case).
- Read `work/turnAdmission.ts` (`readRunningTurnId`), `work/messageProvenance.ts`, `work/attachments.ts`, `work/journal.ts`, `work/messaging.ts`.
- Contracts: `Message.forwardedTo {missionId, title} | null`, `Message.forwardedFrom {outpostName} | null`.

## Decisions already taken

- Tool `forward_message {quests: string[], message?: number}`; this task accepts exactly one id (several answer `Not forwarded: name one quest.` until task 35).
- Source: an owner message delivered to the running turn; the latest, or the 1-based `message` among them. Never text from the tool call.
- Target (unconfirmed default): a quest of the caller's own channel, not Fulfilled, not archived, not a Ritual, not being deleted. Else a refusal naming why.
- Delivery: an owner message (`sender_kind 'user'`, no sender thread) in the quest's top thread, queued behind a running turn, files copied. It counts in `readOwnerTexts` and makes a quest request whose answer names the channel message.
- Once per source message. No confirmation and no undo.
- Table `message_forwards (source_message_id TEXT PRIMARY KEY, mission_id TEXT NOT NULL, target_message_id TEXT NOT NULL, forwarded_at INTEGER NOT NULL)`; column `suggestions.forward_message_id TEXT` (used by task 35).
- Quest journal entry: `The owner's message was forwarded from <Outpost>.`
- Instructions: forward an owner message that clearly belongs to one quest, and say nothing more; `send_thread_message` is for your own words.

## Do not touch

- `send_thread_message` rules; authority rules.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service`
- `bunx biome check packages`
- New `work/forwarding.test.ts`: verbatim text and files; every refused target; a second forward refused; no other thread kind lists the tool; plus the migration test.

On the live development app:

- Nothing to see until task 36.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
