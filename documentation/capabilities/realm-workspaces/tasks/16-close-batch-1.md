# 16 · Verify batch 1 as a whole and record the evidence

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Revised for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Tasks 13, 14, 15 (and through 13 tasks 60 to 63).
Do not run at the same time as: Run alone.

## Outcome

A verification record shows acceptance 4, 5 and 14 checked on the finished batch, folding and notches included, and the owner has the list of what to look at.

## Source

- Specification lines 141, 142, 151, 153.
- Specification, [Folding and notches](../specifications.md#folding-and-notches): record each of its rules as checked or unproven.
- Blueprint, Batch 1, **Proofs**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Create `documentation/verification/YYYY-MM-DD-three-columns.md` (use the date of the run; copy the shape of `2026-12-03-dev-hot-reload.md`).
- Fix nothing silently: a failure becomes a report.

## Decisions already taken

- Record what was run and what was not. The owner's acceptance is not yours to give.
- Changelog and work-in-progress are updated by the thread that owns them: give it the facts.

## Do not touch

- Product code.

## Acceptance

- `bun run typecheck`
- `bun run test`
- `bunx biome check .`
- `bun run package` (outside the sandbox, with approval).

On the live development app:

- At 1200, 1440, a wide screen and under 1170 px: columns as the table says, none squeezed; restart keeps each Outpost; hand the owner this list.
- Folding, in Islands and Flat: fold and bring back each column; each right-edge notch; under 1170 px the way from an errand back to the quest; Expand and its ways out; a fold still there after a restart; the same with the keyboard only.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
