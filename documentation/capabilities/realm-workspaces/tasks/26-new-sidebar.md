# 26 · Put the new sidebar in place

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 21, 22, 23, 24, 25.
Do not run at the same time as: Everything in `shell/realmSidebar` and `shell/sidebar.tsx`; run alone there.

## Outcome

The wide sidebar reads, top to bottom: Realm and host, search, Inbox with its count, the Outposts or Status switch, the view, usage, and the bar (sidebar toggle, Workshop, Crests, Archive, New Realm). The Chronicle, Needs you, Running, the Outposts line and the usage ring are gone from it.

## Source

- Specification lines 57-70, 79.
- Blueprint Batch 2, **Sidebar**, **Bar**, **Inbox**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Rewrite `shell/realmSidebar/realmSidebar.tsx`; create `bottomBar.tsx`, `inboxRow.tsx`; change `shell/sidebar.tsx`, `useRealmSidebarData.ts`, `realmSidebar/sidebarUsage.tsx` (budget meters and provider marks, no ring: compare `git show 0.2.15-Pre-Alpha:apps/app/src/shell/sidebar.tsx`), `shell/wideShell.tsx` (the tucked sidebar's toggle shows the Inbox count and the current Crest), `shell/quickOpen/quickOpenActions.ts` and its runners (`Open the Inbox` in place of the Chronicle action, wide only).
- Delete what only the wide sidebar used: `outpostLine*.ts(x)`, `outpostFlyout.tsx`, `flyoutRules.ts`, `usageRingRules.ts` and their tests; keep `activitySection.tsx`, `activityRules.ts` and what the phone imports.

## Decisions already taken

- View switch kept per device under `outlore:sidebar-view-1`, default Outposts.
- Crests: the existing `CrestSwitcher` (Icons or Dots), each labelled with its Realm's name; they shrink to a minimum, then scroll.
- Lore stays on the Workshop menu; the Archive has its own bar button.
- Sidebar least width 240, set in batch 1 (task 07, `minRailWidth` in `shell/railStorage.ts`); every row fits it.
- Owner's remark on the 0.3.0 foot of the sidebar (gear, then Crest and + in a nested rounded bar), 2026-12-04: its alignment is wrong and it should look like Crest Browser's bottom bar. Not fixed on the current bar; `bottomBar.tsx` is built right here: one bar, every control on one centre line and one baseline, equal gaps, the same height and radius for the gear, the Crests, the Archive button and +, with nothing nested. The owner confirms the look from a screenshot of the dev window (Crest Browser's bar as the reference).

## Do not touch

- The phone's side menu and bar.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check .`

On the live development app:

- The sidebar top to bottom as listed; both views; an Inbox row opens the exact quest; Crests switch Realm; Cmd+B hides it; the narrow window is unchanged.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
