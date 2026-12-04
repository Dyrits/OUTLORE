# 24 · The Inbox page: each row opens the exact quest

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 13, 19.
Do not run at the same time as: 25, 26 (`appScreen.tsx`).

## Outcome

A new Inbox place lists what needs the owner in the Realm; pressing a row switches the channel, opens the quest or errand and scrolls to the request or message.

## Source

- Specification line 61.
- Blueprint Batch 2, **Inbox**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/shell/inboxPage.tsx`, `inboxRules.ts`, test.
- Change `shell/placeCatalog.ts` (place `Inbox`) and `shell/appScreen.tsx` (its `screens` map).
- Reuse `shell/chronicleRows.tsx` and `chronicleFeed.ts` for drawing, `conversation/chronicleTarget.ts` (`ChronicleTargetContext`) to scroll to a message or question.

## Decisions already taken

- Row words: Question `Asks you`; Suggestion `Asks where this goes`; BudgetHold `Budget reached`; ChatterHold `Paused`; Failure `Failed`; MissingFolder `Folder missing`; Unread `<count> new`.
- A channel's row opens that channel. Empty: `Nothing needs you.`
- Nothing on screen leads here until task 26.

## Do not touch

- `shell/chronicleActivity.tsx`, which the phone uses.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell`

On the live development app:

- Nothing yet.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
