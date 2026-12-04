# 32 · What an Outpost conversation must show of its quests' requests

Status: **Proposed, awaiting the owner's approval.**
Batch 3a of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Task 17.
Do not run at the same time as: 19, 28 (contract request lists), 33.

## Outcome

A new request returns the questions, suggestions, holds and failures of a channel's quests and errands, and each question says how far Always allow reaches.

## Source

- Specification line 97.
- Blueprint Batch 3, **Channel requests**.
- Decision record 0033; `documentation/capabilities/action-approval/specifications.md`.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/channelRequests.ts`, `packages/contracts/src/channelRequests.ts`; wire the request as `ReadRealmActivity` is wired.
- Change `packages/contracts/src/questions.ts` (`Question.reach`) and `packages/service/src/policy/` (where `readQuestion` and `insertPermission` are).
- Read `work/approvals.ts`, `work/questions.ts`, `work/attention.ts`, `work/companionThreads.ts`, `work/budgetViews.ts`, `work/lifecycle.ts`.

## Decisions already taken

- Request `ReadChannelRequests {realmId, outpostId | null}`; items tagged Question, Suggestion, BudgetStop, ChatterHold, Failure, each with `{missionId, questTitle, threadId, errandTitle | null, at}` and its existing record.
- Scope: quests (Rituals and their runs included; test a scheduled run waiting for approval) and errands of that Outpost or Borderlands, and Companion threads asked in them. Not the channel's own questions.
- Questions: open, answered by a person, or Withdrawn. Not `AllowedByPermission`, `AllowedByMessage`, `AllowedAutomatically`. The newest 100.
- One BudgetStop item per budget stop however many threads it holds. Failure: a Failed thread.
- `reach` (null when Always allow is not offered): `Always allow covers every quest in <Outpost name>.` or `Always allow covers this quest only.`; it must match what `insertPermission` really saves.
- Nothing is stored for the channel.

## Do not touch

- How answers and permissions work.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service/test/work packages/service/test/policy`
- `bunx biome check packages`
- New `work/channelRequests.test.ts`: each kind and exclusion; two Outposts; after a restart the question is Withdrawn and still listed; reach matches the saved permission.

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
