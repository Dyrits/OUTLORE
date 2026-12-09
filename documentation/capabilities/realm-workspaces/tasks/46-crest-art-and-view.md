# 46 · Add the Crest artwork and a view that draws a Crest by number

Status: **Approved** (CHG-0981). Waits for the owner's go-ahead to publish the 500 Crests, which cannot be undone.
Batch 4 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 45. The owner confirmed on 2026-12-04 that the whole set may be published in the public repository (CHG-0954); publishing cannot be undone.
Do not run at the same time as: 47.

## Outcome

The generated artwork is in the app and a new view draws any Crest by its number, on web and Android code paths; not yet used.

## Source

- Specification lines 47, 149.
- Blueprint Batch 4, **Crest view**.
- Decision record 0035.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Run the script into `apps/app/src/crest/art/`; create `crest/crestArtView.tsx` (web), `crestArtView.native.tsx`, `crestArtRules.ts`, test.
- If the generated files exceed Biome's size limit, exclude them in `biome.json`.

## Decisions already taken

- Props `{number, name, size, isActive?, isDimmed?}`. Web: an image whose source is the SVG as a data address. Native: `SvgXml` of `react-native-svg`.
- Unknown number: a circle with the first letter of `name`.
- A 1 px neutral ring round the art, in the theme's edge color.

## Do not touch

- `crest/crestView.tsx` (replaced in task 49).

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/crest`
- `bunx biome check apps/app`
- Tests over all entries: each parses, ids unique across the set, allowed elements only.

On the live development app:

- Nothing yet. Android drawing is unproved: say so.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
