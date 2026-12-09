# 55 · The desktop and web apps watch every other paired host

Status: **Approved** (CHG-0986).
Batch 5 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Task 54.
Do not run at the same time as: 56.

## Outcome

The app keeps one watch link to each paired host but the selected one, refreshes that host's Realm cards and reachability, and backs off gently; the phone holds none.

## Source

- Specification lines 40-42, 150.
- Blueprint Batch 5, **Host watch**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/realms/hostWatch.ts` (pure state) and `useHostWatch.ts`, tests with a fake client.
- `foundation/useHostConnection.ts`, `client.ts`, `transport.ts`, `useConnectivityWake.ts`, `realms/realmCards.ts`, `realmStore.ts`, `apps/app/test/fixtures/fakeRealmHost.ts`.

## Decisions already taken

- Watched: every paired host but the selected one; plus this computer's service while a remote host is selected. None in the phone app (`isMobileApp`).
- Retry delays double from 1 s to 600 s. Closed after the window has been hidden for 600 s; reopened when shown or the network returns.
- A refused pairing or another release ends the tries; the Crest is dimmed with that reason. (Narrowed by CHG-0993: only an answer from another release ends them.)
- Counts stay in memory; cards are saved as today. Nothing else is asked of a watched host.

## Do not touch

- The selected host's link.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app`
- `bunx biome check apps/app`
- A test: an unreachable host never causes a request to another host.

On the live development app:

- With a second paired computer: its Crest dims when that computer is off, and returns.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
