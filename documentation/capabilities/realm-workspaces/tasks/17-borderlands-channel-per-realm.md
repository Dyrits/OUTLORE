# 17 · Each Realm gets its own Borderlands conversation (migration 0086)

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: None. It changes a few app callers (below); it may run beside batch 1 tasks that do not touch those files.
Do not run at the same time as: 18, 19, 28, 32, 34 (Chronicler and channel files). Migration order: merges and first runs before 0087.

## Outcome

Two Realms of one host have two separate Borderlands conversations; the earlier one stays with the Realm it was filed under, and the origin messages of other Realms' quests move to their own.

## Source

- Specification lines 26, 31, 67.
- Blueprint **Migration rules** and Batch 2 **Realm channels**, **Data**, **Proofs**.
- Decision record `documentation/architecture-decision-record/0032-each-realms-borderlands-has-its-own-channel.md`.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `packages/service/src/work/channels.ts` (move channel keying out of `work/guildmasterPlace.ts`).
- Create `packages/service/src/core/channelStoreMigrations.ts` with `0086_realm_borderlands`, spread into `core/store.ts` after `realmStoreMigrations`.
- Change: `work/guildmasterPlace.ts` (`ensureGuildmaster` keys), `work/questVisibility.ts` (`readChroniclerPlace`, `isHostChroniclerOf`, `moveHostChroniclers`), `work/questOrigins.ts` (`placeQuestOrigin`), `work/parentEcho.ts`, `work/replies.ts` (the Realm of a Reply in a Borderlands channel is that channel's), `work/realmLifecycle.ts` (`eraseRealm`, `previewRealmDelete`, delete and restore), and the start-up path for the repair.
- Change `work/guildmasterPreflight.ts`, which compares the caller's channel with the literal `"borderlands"`: use one `isBorderlandsChannel` helper exported by `work/channels.ts`, and find every other comparison with `GIT_CONFIG_VALUE_0= git grep -n '"borderlands"' -- packages/service/src`.
- Contracts: `packages/contracts/src/controlRequests.ts` `ReadGuildmaster` gains optional `realmId`; `realms.ts` `RealmDeletePreview` gains `borderlandsMessageCount`.
- App callers: find with `GIT_CONFIG_VALUE_0= git grep -n "ReadGuildmaster\|PreviewRealmDelete\|loreCount" -- apps`.
- Test patterns: `packages/service/test/core/latestStoreMigrations.test.ts` (`migrateUntil`), `packages/service/test/work/guildmasterPlace.test.ts`, `realmFeedSeeds.ts`.

## Decisions already taken

- Channel key: an Outpost id, or `borderlands:<realmId>`. The global Chronicler keeps a null channel.
- Migration SQL: `UPDATE missions SET chronicler_channel = 'borderlands:' || realm_id WHERE chronicler_channel = 'borderlands'`.
- Repair, safe to repeat, at start: for each owner quest with no Outpost whose origin message (its top thread's `anchor_message_id`) sits in the `borderlands:` channel of another Realm, call `placeQuestOrigin`.
- `ReadGuildmaster` with `channelId: null` (the Borderlands) uses `realmId`; a missing one means the default Realm. `channelId` left out still means the global Chronicler.
- A Realm's Borderlands conversation is archived, restored and erased with its Realm. A Realm whose conversation holds a message counts as holding content (archived, not deleted at once).
- Only the global Chronicler is re-filed under another Realm by `moveHostChroniclers`.
- Once this migration has run on any kept database it is never edited.

## Do not touch

- Migrations 0001-0085.
- The global Chronicler's history.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check .`
- New test `packages/service/test/core/realmBorderlandsMigration.test.ts`: a two-Realm database migrated, repair run twice; each channel holds its own quests' origins; counts of quests, messages and lore unchanged.
- A test prepares a Ritual from each Realm's Borderlands conversation and is not refused.

On the live development app:

- On throwaway data: two Realms, write in each Borderlands: neither shows the other's messages.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
