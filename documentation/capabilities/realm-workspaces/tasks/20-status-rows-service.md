# 20 · Quests and errands of a Realm with the status shown for each

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: None
Do not run at the same time as: 19 (contract request lists).

## Outcome

A new request returns a Realm's quests and errands with their shown status, Outpost, latest news and age, for the Status view.

## Source

- Specification lines 69, 143.
- Blueprint Batch 2, **Status view**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/statusRows.ts`, `packages/contracts/src/statusRows.ts`; wire the request as `ReadRealmActivity` is wired (`realmRequests.ts`, `requestSources.ts`, `topics.ts`, `realmHandlers.ts`).
- Read `work/missionStates.ts` (`shownStatesOf`, `questStateOf`), `work/missionSummaries.ts`, `work/errandSearch.ts`.

## Decisions already taken

- Request `ReadStatusRows {realmId, statuses}`; only rows of the asked statuses. Row `{missionId, threadId, isErrand, title, questTitle, outpostId, outpostName, status, news, at}`.
- A quest row's status is its roll-up; an errand's is its shown status; an errand stands under its own status even when its quest is listed too.
- Archived quests and errands are read only when `Archived` is asked. Rituals and their runs, Companion quests and channels are not listed.
- News: the latest agent reply's sample, as `lastExchange.reply`.

## Do not touch

- Existing list requests.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service/test/work`
- `bunx biome check packages`
- New `work/statusRows.test.ts`: every status, Archived only on demand, two Realms.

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
