# 41 · A quest with background work reads Waiting and answers only afterwards

Status: **Proposed, awaiting the owner's approval.**
Batch 3d of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Tasks 29, 40.
Do not run at the same time as: 29's files, `work/lifecycle.ts`.

## Outcome

While a background task runs the thread shows Waiting, not Resting; no answer is posted to the Outpost until it ends; abandoned work leaves a line.

## Source

- Specification lines 97, 100.
- Blueprint Batch 3, **Background work**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/backgroundWork.ts` (in memory); change `work/lifecycle.ts` (the only writer of state), `work/turns.ts`, `work/questAnswers.ts` (settled also needs no task), `work/threads.ts` (register the listener), contracts: the `ReadMission` detail gains `background: [{threadId, id, description, command, output, startedAt}]`.

## Decisions already taken

- The registry is lost at restart; start-up already returns Waiting threads to Resting.
- Last task ended with no turn running: Waiting returns to Resting unless a thread beneath is at work.
- A closed idle process or a harness change with tasks left: a thread line `Background work was abandoned.`, and nothing is posted to the Outpost because of it.

## Do not touch

- Turn admission.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service`
- `bunx biome check packages`
- Tests with the stand-in `background <ms>`: Waiting, then the answer after the wake; a closed process leaves the line.

On the live development app:

- With a real Claude quest (the owner's approval): a long command keeps it Waiting.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
