# 27 · Verify batch 2 and record the evidence

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: Tasks 18, 26.
Do not run at the same time as: Run alone.

## Outcome

A verification record shows acceptance 6, 8 and 10 on the finished batch, and the owner's list.

## Source

- Specification lines 143, 145, 147, 153.
- Blueprint Batch 2, **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `documentation/verification/YYYY-MM-DD-realm-sidebar-and-inbox.md`.

## Decisions already taken

- Say what ran and what did not.

## Do not touch

- Product code.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check .`

On the live development app:

- Two Realms: sidebar, both views, Inbox, History, Chronicler, a pinned Outpost seen from a second device.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
