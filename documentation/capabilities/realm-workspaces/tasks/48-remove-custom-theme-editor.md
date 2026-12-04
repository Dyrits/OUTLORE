# 48 · Remove the Custom theme editor

Status: **Proposed, awaiting the owner's approval.**
Batch 4 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: None.
Do not run at the same time as: 44, 49, 50 (`settings`, `realms/appearance`).

## Outcome

A Realm's theme is chosen only among the ready-made ones; no hue, intensity, contrast, gradient, Shuffle or Undo control remains. A Realm with a Custom theme shows its base theme.

## Source

- Specification lines 49, 172.
- Blueprint Batch 4, **Removed**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- `apps/app/src/realms/appearance/` (keep the ready-made choice and the Look rows of `realmAppearanceRows.tsx`), `foundation/customTokens.ts`, `deriveTokens.ts` (a Custom theme derives as its `base`), `backdrop.ts`, `shell/usePageBackdrop.ts` (keep the Islands glow), `foundation/themeRules.ts`, `settings/realmAppearanceCard.tsx`, `realmManagement/createRealmModal.tsx`.
- Their tests under `apps/app/test/foundation`, `realms`, `settings`.

## Decisions already taken

- Contracts still accept `Custom` until task 49. The operating system's Increased Contrast floors stay.
- Choosing a theme applies at once.

## Do not touch

- Service and contracts.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app`
- `bunx biome check apps/app`

On the live development app:

- A Realm's appearance in the Workshop: only ready-made themes, each applying at once.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
