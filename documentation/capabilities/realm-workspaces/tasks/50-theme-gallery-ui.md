# 50 · Themes chosen by pressing a preview

Status: **Proposed, awaiting the owner's approval.**
Batch 4 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 44, 49.
Do not run at the same time as: 51.

## Outcome

Realm settings and Create Realm show one gallery of theme previews; every theme passes the contrast check in light and dark.

## Source

- Specification lines 48-53, 149.
- Blueprint Batch 4, **Theme gallery**, **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/foundation/themes/themeGallery.ts` (registry `{name, label, palettes, style}`) over the existing `foundation/*Palettes.ts`; `settings/themeGalleryRows.tsx`.
- Desktop icon colors per theme: `foundation/desktopTheme.ts`, `themeName.ts`, `apps/desktop/src/appIcon.ts`.
- Contrast helpers: `foundation/colorMix.ts`, `readableTokens.ts`.

## Decisions already taken

- Each preview shows background, surface, text and accent in the current Look, is a button named by the theme, and applies at once.
- State colors are the same across themes.

## Do not touch

- Values of existing themes unless a pair fails; then report which.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app`
- `bunx biome check apps`
- A test over every theme and Look: text pairs at least 4.5:1; icons, control borders and the Crest ring at least 3:1.

On the live development app:

- Owner: tell the themes apart.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
