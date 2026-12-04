# 08 · Resize columns, expand a panel to fill the window, and keyboard order

Status: **Proposed, awaiting the owner's approval.**
Held: to be revised so that pane notches and Fold stay (CHG-0953) before it is started.
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 07.
Do not run at the same time as: 07, 09.

## Outcome

With the switch on: column edges drag (widths remembered, with Equal widths); a panel expands to fill the window and comes back; the keyboard moves through sidebar, channel, quest and errand in order.

## Source

- Specification lines 84 (rules of 0.2.15), 95, 105.
- Blueprint, Batch 1, **Column host**, **Keyboard**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `shell/columns/columnShares.ts` and `columns/columnResizer.tsx`, test `apps/app/test/shell/columnShares.test.ts`; change `columnHost.tsx`.
- Reuse: `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneResizer.tsx` (copy as the resizer) and `sharesOf` / `resizedWeights` from `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneChain.ts`. `foundation/webStyle.ts`, `ui/pointer.ts` give the resize cursor.

## Decisions already taken

- Shares are weights per column kind, one list for the device under `outlore:column-shares-1`; no column goes below 380 px; `columnPlanOf` widths are replaced by weighted widths over the same total.
- `Equal widths` button shows when two or more columns do and forgets the weights.
- Expand fills the window (sidebar and other columns hidden, still mounted); Escape or the same button returns. Not remembered.
- Tab order follows the visual order. A panel opened by a button receives focus; closing it returns focus to that button; Escape in a panel: leave expand first, else go back to the list.

## Do not touch

- `columnPlan.ts` rules (change only to accept weights).

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell/columnShares.test.ts apps/app/test/shell/columnPlan.test.ts apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`

On the live development app:

- Switch on. Drag edges, press Equal widths, expand and Escape, walk the window with Tab only.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
