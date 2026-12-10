# 29 · A finished quest posts one answer to its Outpost's conversation

Status: **Approved** (CHG-0979).
Batch 3a of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Task 28.
Do not run at the same time as: 30, 34, 41 (turn completion).

## Outcome

When everything running for a quest has finished after something the owner asked, its last reply appears once, in full, at the bottom of its Outpost's (or Borderlands') conversation, without waking that conversation's AI.

## Source

- Specification line 97.
- Blueprint Batch 3, **Quest answers** and the bullets after it, **Proofs**.
- Decision record 0033.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/questAnswers.ts`.
- Change `work/turns.ts` (`completeTurn`: call after `endTurn`, same transaction), `work/threadMessages.ts` and `packages/contracts/src/threadRecords.ts` (`Message.questAnswer`), `work/chronicle.ts` (`markThreadRead`); add request `SetQuestAnswers {missionId, isOn}` and `isAnsweringChannel` on the quest summary.
- Read `work/messageStorage.ts` (`appendMessage`), `work/channels.ts`, `work/lifecycle.ts`, `work/pendingMessages.ts`; leave `work/guildmasterReports.ts` as it is.
- Stand-ins: `packages/service/test/fixtures/stand-in-claude.mjs` (`background <ms>`), the fake harness.

## Decisions already taken

- Trigger: only completion of the quest's top thread's turn. Never after an interrupt or stop, a failure, or at start-up. (Widened by CHG-0993: also the turn in which an errand reported. By CHG-1001: also any later turn of such an errand, and a clean end of background work on the quest or on it. In every case the quest's own latest turn must have completed.)
- Settled: no running turn and no undelivered message in the quest's tree, and no thread there Underway, Waiting or in Attention; asides (`is_aside`) are ignored. (Task 41 adds background work.)
- Needs an unanswered request whose message was delivered and a top-thread agent reply newer than the latest such request; else nothing is posted and requests stay open.
- One post answers all open requests: that reply's full text, stored with `appendMessage` in the channel thread, `senderKind 'thread'`, `fromThreadId` the quest's top thread, conversation-only, with the reply's harness and model. It wakes nobody.
- `reply_to_message_id` = the quest's origin message in the channel when it has one. `answers_message_id` = the latest open request when it is not the opening one, else the origin.
- `questAnswer: {missionId, title, answers: {messageId, excerpt} | null}`; `answers` only for a follow-up; excerpt = first line, 90 characters.
- Switch off, Ritual, or archived Outpost: requests marked answered, nothing posted. A moved quest posts to its new channel.
- Marking a channel read also advances each quest top thread's read mark to the `sent_at` of the reply its answer shows.

## Do not touch

- The channel takes no turn because of this.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service`
- `bunx biome check packages`
- New `work/questAnswers.test.ts`: a plain turn; an errand that reports; a background wake; a queued follow-up; a stop; a failure then retry; switch off; channel not woken; exactly one post.

On the live development app:

- On throwaway data: ask something in a quest of an Outpost; the answer appears in the Outpost conversation.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
