# 18 · An Outpost's or Borderlands' assistant sees and acts on its own Realm only

Status: **Proposed, awaiting the owner's approval.**
Batch 2 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Heavy**.
Blocked by: Task 17.
Do not run at the same time as: 34, 35 (channel tools).

## Outcome

In Realm A, the channel's Companion is told of and can reach nothing of Realm B: Outposts, quests, Rituals. The global Chronicler is unchanged.

## Source

- Specification lines 22, 27, 145.
- Blueprint Batch 2, **Realm channels**, **Proofs**.
- Decision record 0032.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read.

## Read and change

- `packages/service/src/work/guildmasterContext.ts` (`readGuildmasterContext`, `readOutpostLines`), `work/startingContext.ts` (`journalByKind.chronicler` serves channel and global alike: pass the channel's Realm for kind `channel`), `work/matching.ts` (`find_missions`), `work/guildmasterDerivation.ts` and `work/guildmaster.ts` (`act_on_mission`, `create_outpost`, `rename_outpost`), the check behind `send_thread_message` (`GIT_CONFIG_VALUE_0= git grep -n mayMessage -- packages/service/src`), `work/questPlacement.ts` (`readThreadRealm`).
- Test helpers: `packages/service/test/work/guildmasterHelpers.ts`, `realmFeedSeeds.ts`.

## Decisions already taken

- For a thread of kind `channel`, the Realm is `readThreadRealm(threadId)`. Lists are cut to it; an id of another Realm gets the same refusal as a missing one.
- `create_outpost` from a channel creates in that Realm. Rituals listed to a channel are its Realm's.
- Kind `chronicler` (global) keeps the whole host.

## Do not touch

- Authority rules in `work/guildmasterProvenance.ts`: loosen none.

## Acceptance

- `bun run typecheck`
- `bun run test packages/service/test/work`
- `bunx biome check packages/service`
- New `work/channelRealmScope.test.ts`: the context text of A's channel holds no title or Outpost name of B; each tool refuses B's ids; the global Chronicler still reaches both.

On the live development app:

- Nothing to see.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
