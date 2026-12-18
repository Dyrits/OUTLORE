# 07 · Panel buttons, the channel following the quest, and memory per Outpost

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Revised for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.4.0-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 06.
Do not run at the same time as: 06, 08, 09, 62, 63; anything touching `shell/topBar.tsx` or `shell/wideShell.tsx`.

## Outcome

With the switch on: one button at the right of the top bar opens and closes the errand panel and shows a dot when an errand needs the owner; the channel has a button for the quest panel; each Outpost reopens as left, also after a restart; opening a quest from anywhere switches to its Outpost; the sidebar tucks below 1400 px; the wide shell follows the column plan's sidebar answer while the switch is on.

## Source

- Specification lines 68, 85, 90, 91, 92, 109-111, 141.
- Specification, [Folding and notches](../specifications.md#folding-and-notches): With the panel buttons and with opening; What is remembered.
- Blueprint, Batch 1, **Errand column**, **Column state**, **Navigation**, **Outpost views**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change `shell/columns/columnHost.tsx`, `shell/topBar.tsx` (the errand button), `shell/wideShell.tsx` (when the switch is on, force the floating placement below 1400 px: see `sidebarPlacementOf` in `shell/sidebarMode.ts`), `shell/railStorage.ts` (`minRailWidth` becomes 240, moved here from task 26; `clampRailWidth` follows).
- Pass `isSidebarShownDocked` to `columnPlanOf`: false while the owner has the sidebar hidden or as an overlay, whatever the width.
- While the switch is on, the wide shell follows the plan's `sidebar` answer: below 1400 px the sidebar is tucked whatever the rail was; from 1400 px a docked sidebar takes the plan's returned `sidebarWidth` (the owner's width, never under 240 px at 1400 px) and the window lays the columns out with the plan's `gap`.
- Create `shell/columns/columnMemory.ts` (pure: what to open for a place, what to save) and `apps/app/test/shell/columnMemory.test.ts`.
- Use `shell/outpostViews.ts` (task 02); `place.hostKey` is `useRealms().activeRealm.hostId`, `realmId` its `id`.

## Decisions already taken

- Superseded by CHG-1026: the errand panel has no top bar button; its notches and an opened errand bring it back, and the focus after it closes with no notch rests on the channel (on the channel's own notch while the channel is folded, CHG-1032). The channel's quest button stays.
- Both buttons apply `toggledColumn` (`columns/columnState.ts`) with whether their column is in the plan's `columns`. The errand button reads `Hide errands` when the errand column is shown, else `Show errands`; the channel's reads `Hide quests` or `Show quests` likewise.
- The errand button's dot shows when any errand of the open quest has `shownState` Attention or Failed. The channel's button carries the same dot, plus the quest's own, while the quest column is not shown.
- Errand panel open or closed: one value for the device (`readErrandPanelOpen`). Quest panel shown, folded columns, `lastPanel`, open quest, open errand per quest, channel tab and quest tab: per Outpost. Expanded is never saved.
- Loading an Outpost builds the `ColumnState` from its view and the device value, then applies `settledColumns`.
- Opening a quest from anywhere first loads its Outpost's view, then applies `revealedColumn("quest")`: the channel stays folded or not as saved. Opening an errand (reply line, list, Quick open, link) applies `revealedColumn("errand")`.
- Anything that points at the channel — an Inbox or Chronicle row, a quest's answer, a forwarded link to a channel message or conversation — applies `revealedColumn("channel")`, so the channel shows even when the Outpost was left with it folded (0.2.15-Pre-Alpha unfolded a channel it was pointed at). Pressing an Outpost itself loads its saved view as left and unfolds nothing.
- Choosing another quest shows that quest's last errand on this device, else the errand list, and does not bring back a closed errand panel.
- The channel is always the open quest's Outpost.
- A quest moved to another Outpost while open: the panel returns to its list with `Moved to <name>.` and a button `Go there`.
- Call `recordRecentQuest` each time a quest opens.
- No `Back to the quest` button: below 1170 px the way back is the quest's notch (task 62), and until then the channel's `Show quests`.

## Do not touch

- The old pane host and sidebar content.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`
- Tests: save then load from a fresh store reopens the same quest and errand, with the same folded columns and `lastPanel`; a saved state with every column folded loads with one unfolded; a vanished quest or errand is dropped; opening a quest keeps a saved channel fold; choosing another quest leaves a closed errand panel closed; a navigation that points at the channel unfolds a folded one, while pressing the Outpost keeps it; the shell's sidebar width and gap while the switch is on are the plan's; each other rule above that is pure.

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
