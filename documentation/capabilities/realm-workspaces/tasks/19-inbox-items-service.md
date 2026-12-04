# 19 · One list of what needs the owner in a Realm

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 17.
Do not run at the same time as: 20, 32, 53 (contract request lists).

## Outcome

A new request returns exactly what needs the owner in a Realm, with where to open each row.

## Source

- Specification line 61.
- Blueprint Batch 2, **Attention**, **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/attentionItems.ts`, `packages/contracts/src/inbox.ts`, `inboxRequests.ts`; wire like `realmRequests.ts` (`requests.ts`, `results.ts`, `index.ts`, `requestSources.ts` as `shared`, `topics.ts` as `["work"]`) with a handler beside `work/realmHandlers.ts`.
- Share SQL with `work/chronicle.ts` (`isUnreadAtOf`, `lastThreadActivityAtOf`); read `work/realmActivity.ts`, `work/questVisibility.ts`.

## Decisions already taken

- Request `ReadInbox {realmId}` returns `{rows}`; row `{kind: "Question" | "Suggestion" | "BudgetHold" | "ChatterHold" | "Failure" | "MissingFolder" | "Unread", at, title, outpostId, missionId, threadId, questionId | null, messageId | null, count}`.
- Sources: open `questions`; open `suggestions`; threads in Attention with `blocker` Budget, Chatter or MissingWorkspace; Failed threads; unread agent or thread messages, one row per thread with its count.
- Included: open quests, Rituals and their runs included, their errands, and the Realm's channels (the row names the channel's Outpost); test a scheduled run waiting for approval and one that failed. Excluded: ended or deleted quests, Companion quests, the global Chronicler.
- A request stays until resolved; an unread row goes when the thread is read. Newest first.
- Export `needsOwnerOf(realmId)`: the number of rows other than Unread (task 53 uses it).

## Do not touch

- `ReadChronicle` and `ReadRealmActivity`: the phone keeps using them.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service/test/work`
- `bunx biome check packages`
- New `work/attentionItems.test.ts`: two Realms, one case per source and per exclusion, exact rows and `needsOwnerOf`.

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
