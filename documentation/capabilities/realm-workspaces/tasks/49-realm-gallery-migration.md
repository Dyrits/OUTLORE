# 49 · Realms store a Crest number and a ready-made theme (migration 0089)

Status: **Proposed, awaiting the owner's approval.**
Batch 4 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Tasks 34 (migration 0088 exists), 47, 48.
Do not run at the same time as: Everything touching Realm contracts; run alone.

## Outcome

Every app draws and picks Crests from the gallery; the host stores a Crest number; Custom themes exist nowhere.

## Source

- Specification lines 47, 48, 49, 126, 147.
- Blueprint **Migration rules** and Batch 4 `0089_realm_gallery`.
- Decision record 0035.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Add `0089_realm_gallery` in a migrations file spread last in `packages/service/src/core/store.ts`.
- Contracts `packages/contracts/src/realms.ts` (`RealmCrest`, `RealmTheme`, `defaultRealmCrest`, gradient types), service `work/realms.ts`.
- App: `crest/` (replace `crestView.tsx` by `crestArtView`, `crestEditor.tsx` by the gallery; delete `crestRules.ts` and `foundation/customTokens.ts`), `realms/realmCards.ts` (new key `outlore:realm-cards-2`), `settings/realmRow.tsx`, `realmIdentityCard.tsx`, `realmManagement/`, `shell/topBar.tsx`, `sideMenu.tsx`, `quickOpen/quickOpenRow.tsx`, `realmSidebar/`, `crest/crestPill.tsx`.

## Decisions already taken

- `RealmCrest = {number: positive integer}`; `RealmTheme = {_tag: "Classic", name}`.
- Migration: add `crest_number INTEGER NOT NULL DEFAULT 6`; drop `crest_hue` and `crest_emblem`; rewrite each Custom `theme_json` to `{"_tag":"Classic","name": base}`. No old Crest is carried over.
- A new store's Iskios gets Crest 6. `0085_realms` (`core/realmStoreMigrations.ts`) imports `defaultRealmCrest`: replace that import by the same literal values (hue 38, emblem `compass`) so it still writes exactly what it wrote before.
- Old device cards are removed and refilled on connection.
- Once run on a kept database the migration is never edited.

## Do not touch

- Earlier migrations.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check .`
- New `core/realmGalleryMigration.test.ts`: a store with a Custom theme and a drawn Crest, migrated; and a fresh store.

On the live development app:

- Create a Realm with a Crest; change it; check the sidebar bar, top bar, Quick open and the narrow side menu.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
