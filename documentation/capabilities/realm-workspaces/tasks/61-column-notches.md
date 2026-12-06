# 61 · Column notches: which notches stand on which column edge

Status: **Approved by the owner on 2026-12-04 (CHG-0957).**
Added for pane folding on 2026-12-04 (CHG-0955).
Batch 1 of the [Realm workspaces](../specifications.md) revision for 0.3.1-Experimental; design in the [blueprint](../blueprint.md).
Suggested model tier: **Balanced**.
Blocked by: Task 01.
Do not run at the same time as: 13 (it deletes the folder `childStatus` moves out of); anything changing `shell/paneStrip.tsx`.

## Outcome

A tested pure function says which notches each shown column carries on its left and right edge and what each does, and the notch component can sit across the gap between two columns again. The columns do not draw them yet; today's panes look as before.

## Source

- Specification, Folding and notches: Fold and notches.
- Blueprint, Batch 1, **Column notches**.
- Behavior it comes from: `git show 0.2.15-Pre-Alpha:apps/app/src/shell/paneNotches.ts` and `paneStrip.tsx` of the same tag.

Specification line numbers are those of [the specification](../specifications.md) at commit `4d1bf6b4`; they still hold in the current file, which is the one to read. Folding is its last section, [Folding and notches](../specifications.md#folding-and-notches).

## Read and change

- Create `apps/app/src/shell/columns/columnNotches.ts` and `apps/app/test/shell/columnNotches.test.ts`.
- Move (`git mv`) `shell/arrangement/childNotches.ts` to `shell/columns/childStatus.ts` and `apps/app/test/shell/childNotches.test.ts` to `childStatus.test.ts`; fix the imports (`git grep -n "childNotches\|childStatusOf" apps/app`), `shell/arrangement/index.ts` included.
- Change `shell/paneNotches.ts`: add `straddleReachOf(gap)` as at the tag.
- Change `shell/paneStrip.tsx`: add the optional props `gap = 0` and `isStraddling = false` to `PaneNotches`, drawn as at the tag. With neither given it draws as today.
- Read: `shell/paneHostRules.ts` (`paneNotchOf`: the kinds, titles and dots used today), `foundation/outpostMark.ts`.

## Decisions already taken

- `columnNotchesOf(input)` returns a function of a shown column's kind giving `{left: NotchPart[], right: NotchPart[], isStraddling, paddingLeft, paddingRight}`.
- Input: `{shown: ColumnKind[] /* the plan's columns, in order */, away: ColumnKind[], gap, outpost: {id: string | null; name: string}, quests /* {state, isArchived?} of the Outpost's quests */, quest: {title, state, isRitual} | null /* the quest open in the quest column */, errands /* {state, isArchived?} of that quest's errands */, onReveal(kind), onQuestList(), onErrandList(), onNewQuest()}`.
- Column order is channel, quest, errand. **Left** notches of a shown column: the away columns that stand directly before it, with no shown column between, in order. Pressing one calls `onReveal(kind)`. Each notch part, left and right, carries an id (`column-notch-<kind>`), so tests can find it and task 63 can move focus to it.
- A channel notch: kind `borderlands` when `outpost.id` is null, else `outpost`; title the Outpost's name; state `outpostMarkOf` of the quests' states. A quest notch with a quest open: kind `ritual` or `quest`; its title and state. With no quest open: kind `list`, `listOf` quest, title `Quests`, state `childStatusOf(quests)`.
- **Right** notches: only on the last shown column. `channel`: `childPartsOf("quest", childStatusOf(quests), onNewQuest, onQuestList)`, so `New quest` then `Quests`. `quest` with a quest open: `childPartsOf("errand", childStatusOf(errands), null, onErrandList)`, so only `Errands`. `quest` with no quest open, and `errand`: none.
- Away columns with no shown column after them give no left notch.
- `isStraddling` = it has left notches and is not the first shown column. `paddingLeft` = 0 with no left notch, `straddleReachOf(gap)` when straddling, else `notchWidth`. `paddingRight` = `notchWidth` with right notches, else `straddleReachOf(gap)` when the next shown column straddles, else 0.

## Do not touch

- `shell/paneTreeHost.tsx` and the old pane host, apart from import paths.

## Acceptance

- `bun run typecheck`
- `bun run test apps/app/test/shell`
- `bunx biome check apps/app/src/shell apps/app/test/shell`
- Exact cases (`notchWidth` is 26):
  1. All three shown: no notch anywhere.
  2. Shown quest, errand; away channel: the quest column's left has the channel notch with the Outpost's name, not straddling, `paddingLeft` 26.
  3. Shown channel, errand; away quest; gap 10: the errand's left has the quest notch, straddling, `paddingLeft` 8; the channel's `paddingRight` 8.
  4. Case 3 with no quest open: that notch is the `Quests` list notch.
  5. Shown errand; away channel, quest: two left notches, channel then quest, not straddling.
  6. Shown channel; away quest: channel right `New quest`, `Quests`; each calls its function; no left notch.
  7. Shown channel, quest; away errand; quest open: quest right is `Errands` only; with a Ritual the same; nothing is ever titled `New errand`.
  8. Shown channel, quest; quest panel on its list: no right notch.
  9. The `Quests` and `Errands` dots show the most urgent child; archived and finished children give no dot.

On the live development app:

- Today's panes: fold one and check its notch looks as before.

## Rules

- Read `AGENTS.md` and `documentation/conventions.md` first; before changing `apps/app` read `apps/app/AGENTS.md`; before writing Effect code read `packages/service/node_modules/effect/AGENTS.md`.
- Terms: quest, errand, Outpost, Realm, Borderlands, Crest (see `documentation/glossary.md`). Code identifiers keep `mission`, `workspace`, `guildmaster`.
- Paths without a root are under `apps/app/src/` (app) or `packages/service/src/` (service), as the surrounding text says. Confirm a named file or symbol exists before editing; if the code contradicts this task, stop and report instead of inventing.
- Start from a branch that already holds every blocking task. Git commands take the prefix `GIT_CONFIG_VALUE_0=`. Never push. Commit only when whoever assigned you the task says so; a commit message ends with the attribution line `AGENTS.md` describes.
- Checks run with the commands under Acceptance. Report failures with their output, and what you did not run.
- Live check: `OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, on throwaway data only (never the owner's `Outlore Dev` database from an unmerged branch). Port 8081 must be free. Inside a thread's sandbox the file watcher fails, so it runs outside the sandbox, which needs approval; if you cannot run it, list the checks for the owner.
- Keep files under 256 lines where you can (hard limit 512). Logic a component decides with goes in a plain `.ts` module with tests.
- Do not edit specifications, the blueprint, decision records, the glossary, the changelog or work-in-progress unless the task names the file; report gaps.
