# 59 · Prove the remaining acceptance lines and write the release notes

Status: **Built** (CHG-1019), approved by the owner on 2026-12-15. The record is [2026-12-15-realm-workspaces-revision.md](../../../verification/2026-12-15-realm-workspaces-revision.md); the live checks are the owner's.
Closes the [Realm workspaces](../specifications.md) revision for 0.4.0-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 16, 27, 43, 52, 57.
Do not run at the same time as: Run alone.

## Outcome

Every acceptance line of the specification has a recorded verdict, the release names what it breaks, and the documents say what is built.

## Source

- Specification lines 134-151 (acceptance) and 160 (requirements).
- Blueprint **Acceptance** and **Requirements**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `documentation/verification/YYYY-MM-DD-realm-workspaces-revision.md`.
- Append to `documentation/changelog/0.4.0-Experimental.md` the breaking-changes entry: splits, Pins of quests, Custom themes and drawn Crests removed, and what changed since 0.2.15-Pre-Alpha.
- Update the status lines of the specification, glossary, blueprint and `documentation/work-in-progress.md`; this task names them, so they may be edited.

## Decisions already taken

- Re-run acceptance 1, 2, 7, 9 and 11, which no batch-closing task names. A line that cannot be run is recorded as unproven.

## Do not touch

- Product code.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check .`

On the live development app:

- Owner: switch between two Realms; Quick open lists the current Realm first.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
