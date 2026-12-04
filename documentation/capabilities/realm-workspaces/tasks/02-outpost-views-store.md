# 02 · Remember on this device what each Outpost had open

Status: **Approved by the owner on 2026-12-04 (CHG-0954)**; two remembered values added for pane folding the same day (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: None
Do not run at the same time as: None (new files only).

## Outcome

A tested device store saves and reloads, for each Outpost and each Realm's Borderlands, the open quest, the open errand of each quest, the panel, fold and tab choices, plus the recently opened quests and whether the errand panel is open.

## Source

- Specification lines 68, 85, 91, 141 (an Outpost comes back as left, also after a restart).
- Specification, [Folding and notches](../specifications.md#folding-and-notches), What is remembered.
- Blueprint, Batch 1, **Outpost views**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/shell/outpostViews.ts` and `apps/app/test/shell/outpostViews.test.ts`.
- Read: `apps/app/src/foundation/deviceStorage.ts` (use its `DeviceStorage` type and `deviceStorage`; `deviceStorage.native.ts` is the phone's), `apps/app/src/realms/realmCards.ts` (pattern of an in-memory storage fake and schema decoding with `effect` `Schema`).

## Decisions already taken

- Keys: `outlore:outpost-views-1` (views and recent quests, one JSON value) and `outlore:errand-panel-1` (`"1"` or `"0"`, default closed).
- `Place = {hostKey: string; realmId: string; outpostId: string | null}` (null is the Borderlands).
- `OutpostView = {questId: string | null; isQuestPanelShown: boolean; foldedColumns: ReadonlyArray<"channel" | "quest">; lastPanel: "quest" | "errand"; errandByQuest: Record<string, string>; channelTab: string | null; questTab: string | null}`; default `{questId: null, isQuestPanelShown: true, foldedColumns: [], lastPanel: "quest", errandByQuest: {}, channelTab: null, questTab: null}`.
- A folded errand column is a closed errand panel, so it is the device value below and never in `foldedColumns`.
- Exports: `loadOutpostView(place, storage?)`, `saveOutpostView(place, view, storage?)`, `recordRecentQuest(hostKey, questId, storage?)`, `listRecentQuestIds(hostKey, storage?)` (newest first, no duplicates, at most 200 per host), `readErrandPanelOpen(storage?)`, `rememberErrandPanelOpen(isOpen, storage?)`, `createMemoryViewStorage()`.
- Unreadable or foreign stored text loads as the default and is never thrown. Time is not stored: order in the list is the recency.
- Expanding a panel is not stored.

## Do not touch

- `shell/arrangement/` (still in use until task 13). Nothing reads the new store yet.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/outpostViews.test.ts`
- `bunx biome check apps/app/src/shell/outpostViews.ts apps/app/test/shell/outpostViews.test.ts`
- Tests: round trip through a fresh read of the same memory storage, with a folded channel and `lastPanel` errand; a stored view naming another column in `foldedColumns` loads as the default; two places never see each other's view; damaged text gives the default; the recent list moves a reopened quest to the front and stops at 200.

On the live development app:

- Nothing to look at.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
