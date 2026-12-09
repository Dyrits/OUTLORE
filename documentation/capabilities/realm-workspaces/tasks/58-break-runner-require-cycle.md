# 58 · Optional: stop the development server's require cycle warning

Status: **Built** (CHG-0999), chosen by the owner on 2026-12-09. The move this task describes does not break the cycle: see Result.
Optional cleanup of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: None.
Do not run at the same time as: 44.

## Outcome

`bun run dev` no longer prints a require cycle among the Companion editors.

## Source

- The owner's request, 2026-12-04.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- The cycle: `apps/app/src/editors/runners.tsx` imports `companionPicker.tsx`, which imports `presetEditor.tsx`, then `presetChainEditor.tsx`, then `presetChainRows.tsx`, which imports `RunnerPickers` from `runners.tsx`.
- Create `editors/runnerPickers.tsx`, move `RunnerPickers` and only what it needs there, and import it from `presetChainRows.tsx` and from any other caller.

## Decisions already taken

- A move only: no change of behaviour or style.

## Result

- Moving `RunnerPickers` alone leaves the cycle: `RunnerPickers` itself imports `companionPicker.tsx`. The preset chain rows draw it only as `isPanel`, which needs `CompanionBody` and nothing of the picker.
- Built instead: `editors/useRunnerPicker.ts` (what the pickers decide with), `editors/runnerPanel.tsx` (the `isPanel` content, drawn by `presetChainRows.tsx`) and `editors/runnerPickers.tsx` (`RunnerPickers`, now using the hook); `editors/runners.ts` keeps `Runner` and `useHarnesses` for the other folders. The five callers of `RunnerPickers` and one test's mock import it from `runnerPickers`.
- `test/scripts/editorImports.test.ts` fails on any import cycle among the files of `editors/`; it found exactly this one before the change.

## Do not touch

- The rest of `editors/`.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/editors`
- `bunx biome check apps/app/src/editors`

On the live development app:

- `bun run dev`: no `Require cycle` line naming these files.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
