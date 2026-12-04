# 44 · Corner radii, outlines and fonts come from the theme

Status: **Proposed, awaiting the owner's approval.**
Batch 4 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: None. Schedule when no other app task is running.
Do not run at the same time as: Every app task: it edits about 90 files. Run alone.

## Outcome

Nothing looks different; components read radii, outline and fonts from the theme, so a later theme can differ in style.

## Source

- Specification line 173 (styles later).
- Blueprint Batch 4, **Theme gallery**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- `apps/app/src/foundation/theme.ts` (`radii`, `round`, `outlineOf`, `fonts`), `foundation/themeContext.tsx` (`makeThemedStyles`), `foundation/deriveTokens.ts`.
- Every importer: `GIT_CONFIG_VALUE_0= git grep -ln "radii\|outlineOf\|fonts" -- apps/app/src`.

## Decisions already taken

- Add `style: {radii, outlineWidth, fonts}` to the derived theme, with today's values for every theme. `makeThemedStyles((colors, style) => ...)`; the old static exports go at the end.
- If asked to commit: first add the new form, then migrate and delete the old.

## Do not touch

- Any value, color or layout.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check apps/app`
- `GIT_CONFIG_VALUE_0= git grep -n "import {[^}]*radii" -- apps/app/src` prints nothing.

On the live development app:

- Walk the sidebar, columns and Workshop in light and dark: unchanged.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
