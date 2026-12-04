# 54 · A frugal link for watching: its own path, no direct channel, slow ping

Status: **Proposed, awaiting the owner's approval.**
Batch 5 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Task 53.
Do not run at the same time as: 55.

## Outcome

The desktop can open a watch link through its service, and browsers their own, pinging every 120 s with no direct-channel upgrade.

## Source

- Specification line 40.
- Blueprint Batch 5, **Host watch**, **Cost**.
- Decision records 0016, 0034.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- `packages/service/src/server.ts` (`bridgeToHost`; add route `/host/<id>/watch`), `remote/controller.ts` (`openHostChannel` without `direct`), `packages/relay/src/keepAlive.ts` and `client.ts` (the interval becomes a parameter), `packages/controller/src/browserLink.ts`, `hostLink.ts`; app `foundation/hosts.ts` (`hostEndpointOf`).

## Decisions already taken

- A watch link pings every 120,000 ms; the default stays 25,000. Pong and open timeouts unchanged.
- No WebRTC upgrade on a watch link.
- If the relay's committed Worker bundle goes stale, run `bun run bundle` in `packages/relay`; deploy nothing.

## Do not touch

- Pacing of full links.

## Acceptance

- `bun run typecheck`
- `bun run test packages`
- `bunx biome check packages`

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
