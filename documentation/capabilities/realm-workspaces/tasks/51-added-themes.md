# 51 · Add three more themes

Status: **Proposed, awaiting the owner's approval.**
Batch 4 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 50.
Do not run at the same time as: 50.

## Outcome

Three more themes appear in the gallery, pass the contrast test, and their swatches are shown to the owner to keep or drop.

## Source

- Specification line 49.
- `documentation/research/crest-theming-2026-12-01.md`, `crest-forge-2026-12-03.md`.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- New palette files beside `foundation/monoPalettes.ts`; add the names to `ClassicThemeName` (contracts) and the registry.

## Decisions already taken

- Agreed (CHG-0954): three, each kept or dropped by the owner from samples; colors only, light and dark each: `Deep Night` (blue-black, in the direction of Crest Browser's Midnight), `Tide` (teal, Ocean), `Parchment` (warm paper, Linen).
- Use no color table or file copied from Crest Browser (its code is MPL) and not the name Crest: derive your own values.
- State colors untouched.

## Do not touch

- Existing themes.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app`
- `bunx biome check .`
- Save one picture or table of the swatches in the report.

On the live development app:

- Owner: keep or drop each.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
