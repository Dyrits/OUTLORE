# 37 · An errand's multiple-choice question goes to its quest, not the owner

Status: **Proposed, awaiting the owner's approval.**
Batch 3c of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: None
Do not run at the same time as: 38 follows it.

## Outcome

When an errand asks a choice question, Outlore sends it to the errand's parent as a message and tells the errand to end its turn and wait; only when the parent cannot answer does the owner get a card.

## Source

- Specification line 99.
- Blueprint Batch 3, **Errand questions**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/errandQuestions.ts`.
- Change `work/askOwner.ts` (`askOwnerFor`, the `prompt.choices` branch), `work/threadToolHandlers.ts` (`answer_prompt`, the choices branch), errand instructions in `harness/instructions.ts` (`threadInstructionsOf`).
- Read `work/threadKind.ts`, `work/messaging.ts`, `work/chatter.ts`.

## Decisions already taken

- Applies to thread kind `errand` only (not quest, aside, Ritual run, channel, Companion). Approvals, confirmations, folder questions, budget holds and failures still go to the owner.
- Message to the parent, from the errand: `Errand "<title>" asks:`, each question with its options, then `Answer with send_thread_message to <errand id>.`
- Text returned to the errand: `Your question was sent to your quest. The owner does not answer errands. End your turn now; the answer arrives as a message.`
- The owner is asked instead when the parent is Failed, Stopped, Fulfilled or archived, or the chatter guard paused the pair.
- Errand instructions add: `You cannot talk to the owner. Ask your parent with send_thread_message.`

## Do not touch

- Permission rules.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service`
- `bunx biome check packages/service`
- New `work/errandQuestions.test.ts` with each harness stand-in that can ask: a message in the parent and no card; each fallback; the answer wakes the errand. Report any harness whose refusal text does not reach the model.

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
