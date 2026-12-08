# 47 · A searchable Crest picker with Shuffle

Status: **Built** (approved in CHG-0981, delivered in CHG-0982) with `entries` and `renderCrest` as props, since task 46 has not landed; task 46 binds the generated index and the art view.
Batch 4 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 46.
Do not run at the same time as: 49.

## Outcome

A component shows the 500 Crests in a grid, searchable by name, family or symbol, with Shuffle. Not yet used.

## Source

- Specification line 47.
- Blueprint Batch 4, **Crest gallery**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/crest/crestGallery.tsx`, `crestSearch.ts`, test.

## Decisions already taken

- Props `{selected: number, onSelect(number)}`. A virtualized list (`FlatList`). Search ignores case and matches name, family or symbol; none: `No Crest by that name.`
- Shuffle picks another number among the current matches. Each cell is a button named after its Crest; the selected one is marked for screen readers.

## Do not touch

- `crest/crestEditor.tsx`.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/crest`
- `bunx biome check apps/app/src/crest`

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
