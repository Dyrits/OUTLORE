# 07 · Panel buttons, the channel following the quest, and memory per Outpost

Status: **Proposed, awaiting the owner's approval.**
Held: to be revised so that pane notches and Fold stay (CHG-0953) before it is started.
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 06.
Do not run at the same time as: 06, 08, 09; anything touching `shell/topBar.tsx` or `shell/wideShell.tsx`.

## Outcome

With the switch on: one button at the right of the top bar opens and closes the errand panel and shows a dot when an errand needs the owner; the channel has a button for the quest panel; each Outpost reopens as left, also after a restart; opening a quest from anywhere switches to its Outpost; the sidebar tucks below 1400 px.

## Source

- Specification lines 68, 85, 90, 91, 92, 109-111, 141.
- Blueprint, Batch 1, **Errand column**, **Navigation**, **Outpost views**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change `shell/columns/columnHost.tsx`, `shell/topBar.tsx` (the errand button), `shell/wideShell.tsx` (when the switch is on, force the floating placement below 1400 px: see `sidebarPlacementOf` in `shell/sidebarMode.ts`).
- Pass `isSidebarShownDocked` to `columnPlanOf`: false while the owner has the sidebar hidden or as an overlay, whatever the width.
- Create `shell/columns/columnMemory.ts` (pure: what to open for a place, what to save) and `apps/app/test/shell/columnMemory.test.ts`.
- Use `shell/outpostViews.ts` (task 02); `place.hostKey` is `useRealms().activeRealm.hostId`, `realmId` its `id`.

## Decisions already taken

- The errand button's label is `Show errands` or `Hide errands`; pressing it also shows the quest panel when hidden. The dot shows when any errand of the open quest has `shownState` Attention or Failed. The channel's button is `Show quests` / `Hide quests` and carries the same dot, plus the quest's own, while the quest panel is hidden.
- Errand panel open or closed: one value for the device. Quest panel shown, open quest, open errand per quest, channel tab and quest tab: per Outpost.
- Choosing another quest shows that quest's last errand on this device, else the errand list.
- The channel is always the open quest's Outpost.
- A quest moved to another Outpost while open: the panel returns to its list with `Moved to <name>.` and a button `Go there`.
- Call `recordRecentQuest` each time a quest opens.
- Below 1170 px the panel opened last is `lastPanel` in the column plan; an errand over the quest keeps a back button `Back to the quest`.

## Do not touch

- The old pane host and sidebar content.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`
- Tests: save then load from a fresh store reopens the same quest and errand; a vanished quest or errand is dropped; each rule above that is pure.

On the live development app:

- Switch on (task 06). Open a quest and an errand, change Outpost, come back; quit and start again; resize the window across 1400 and 1170 px.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
