# 39 · Find out what Claude Code reports about background commands

Status: **Proposed, awaiting the owner's approval.**
Batch 3d of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: The owner's approval to run the real Claude Code (it uses the owner's subscription).
Do not run at the same time as: None.

## Outcome

A verification record states, from real runs, which fields background task events carry, whether a task links to the command that started it, and whether its output can be read.

## Source

- Specification line 100.
- Blueprint Batch 3, **3d**, **Probe first**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Read `documentation/verification/2026-11-20-background-wake-turns.md`, `packages/service/src/harness/claude.ts` (`observe`), `claudeTurn.ts`, `claudeEvents.ts`, `packages/service/test/harness/claudeLive.test.ts` (opt-in pattern).
- Create `documentation/verification/YYYY-MM-DD-claude-background-tasks.md`.

## Decisions already taken

- Run in a throwaway folder with harmless commands (`sleep 20 && echo done`). Record raw event fields with anything personal removed.
- If a field is absent, write that; tasks 40 to 42 then show only what exists.

## Do not touch

- Product code.

## Acceptance

- The record names the Claude Code version and every command run.

On the live development app:

- Nothing.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
