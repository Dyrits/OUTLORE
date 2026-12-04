# 53 · A paired device can ask a host only how much each Realm needs the owner

Status: **Proposed, awaiting the owner's approval.**
Batch 5 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Task 19.
Do not run at the same time as: 54.

## Outcome

A session that asks to watch receives its host's Realm cards with a needs-you count when they change, and nothing else.

## Source

- Specification lines 40, 42, 150.
- Blueprint Batch 5, **Watch**.
- Decision record 0034.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Contracts: request `WatchRealms {}` and frame `RealmWatch` in `packages/contracts/src/frames.ts`; service `core/sessions.ts`, `serviceHandler.ts`, `remote/hostSession.ts`, `remote/hostAuthentication.ts` (how a paired device's session is added), `server.ts` (loopback).
- `needsOwnerOf` (task 19); Realm records from `work/realms.ts`.

## Decisions already taken

- Result and frame: `{realms: [{id, name, crest, theme, look, position, needsOwner}]}`.
- `needsOwner` leaves unread messages out (unconfirmed default).
- A watch session gets no `Changed`, `Draft`, terminal or phone frame, and every request but `WatchRealms` is refused on it.
- Counts are recomputed at most once every 5 s and only while someone watches; a frame is sent only when the value differs.

## Do not touch

- Full sessions' frames.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service/test/core packages/service/test/remote packages/service/test/work`
- `bunx biome check packages`
- Tests with the test clock: a watcher receives no other frame; other requests are refused.

On the live development app:

- Nothing.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
