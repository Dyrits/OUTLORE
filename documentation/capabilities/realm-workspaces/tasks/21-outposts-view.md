# 21 · Outposts list with status dots, unfolding quests and errands

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 02, 13.
Do not run at the same time as: 22, 26 (`shell/realmSidebar`).

## Outcome

A component lists the Realm's Outposts, pinned first, each with a status dot and an arrow, folded at first, that unfolds its quests and errands; the Borderlands stands apart under a dividing line. Built and tested, not mounted.

## Source

- Specification lines 66, 67, 68, 143.
- Blueprint Batch 2, **Outposts view**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `apps/app/src/shell/realmSidebar/outpostTree.tsx`, `outpostTreeRules.ts`, `outpostOrder.ts`, tests under `apps/app/test/shell/`.
- Reuse from the tag (rename realm to Outpost): `git show 0.2.15-Pre-Alpha:apps/app/src/shell/railQuests.tsx`, and the same folder's `railRows.tsx`, `railOutline.ts`, `railStyles.ts`, `realmRoster.ts`. Take what these rows need; keep each new file under 256 lines.
- Current code: `shell/outpostRoster.ts`, `foundation/outpostMark.ts`, `shell/realmSidebar/outpostLineRules.ts`, `shell/useRealmSidebarData.ts`.

## Decisions already taken

- Order: `outpostOrderOf` = pinned first, then the host's list order; a new Outpost last. The phone's side menu uses the same function (change `shell/phoneChoices.ts`).
- Dot: the Outpost's mark by the priority in mission-tracking (Failed, Attention, Underway, Waiting, Resting; Fulfilled when all are).
- Arrow folded at first, kept per device and Realm under `outlore:outpost-folds-1`. A quest's errands are read (`ReadThreadTree`) only while unfolded.
- Pressing a name opens the Outpost; a quest or errand row opens it. The Borderlands row has no pin, drag, menu, rename or removal.
- A `New Outpost` row ends the Outpost list.

## Do not touch

- The mounted sidebar (task 26).

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`

On the live development app:

- Nothing yet.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
