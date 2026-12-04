# 15 · New Ritual button at the head of the Rituals list

Status: **Approved by the owner on 2026-12-04 (CHG-0954).**
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Light**.
Blocked by: None
Do not run at the same time as: None.

## Outcome

The channel's Rituals tab starts with a New Ritual button that opens the Ritual form for that Outpost.

## Source

- Specification line 97.
- Blueprint, Batch 1, **Quest column**.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- Change `apps/app/src/shell/channelQuests.tsx` (the `show === "Rituals"` branch).
- Reuse `useRitualFormNavigation` (`rituals/ritualFormNavigation.ts`), as `shell/sidebar.tsx` calls it: `{kind: "create", originMissionId: null, outpostPath}`; `outpostPath` is the Outpost's path from the listing's `workspaces`, null in the Borderlands.
- Use the `NewReplyCard` already used for New quest, label `New Ritual`.

## Decisions already taken

- Wide window only (`isTouch` false); the phone is unchanged.

## Do not touch

- The Quests list.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell apps/app/test/rituals`
- `bunx biome check apps/app/src/shell/channelQuests.tsx`

On the live development app:

- Open an Outpost, Rituals tab, press New Ritual: the form offers that Outpost.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
