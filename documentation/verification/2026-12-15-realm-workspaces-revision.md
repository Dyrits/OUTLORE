# Proof: the Realm workspaces revision, every acceptance line (task 59)

This closes the revision of [Realm workspaces](../capabilities/realm-workspaces/specifications.md) that ships as 0.4.0-Experimental (named 0.3.1-Experimental until CHG-1018), by giving each of its 14 acceptance lines one verdict. It re-runs the lines no batch-closing task named (1, 2, 7, 9 and 11) and takes the others from the batch records, which it links.

- **Date:** 2026-12-15
- **Revision checked:** `3d999f6d` (`main` after pull request 47), on a Linux container with no display, no phone and no second computer
- **Overall verdict:** **not proven.** Every line that a test can decide holds, and the whole suite passes. Nothing was seen on a running window, on Android or on a second computer, so every line that needs one stays unproven, and the Human acceptance paragraph of the specification is the owner's.

## Checks run now

| Check | Result |
| --- | --- |
| `bun install --frozen-lockfile`, then `bun run typecheck` | all 7 workspaces exit 0 |
| `bunx biome check .` | 2,142 files; 6 warnings and 1 info, the ones every batch record lists; no error |
| `bun run test` (Electron as Node, as the root script runs it) | 668 files passed and 5 skipped; 5,451 tests passed and 64 skipped |
| The seven files of lines 1, 2, 9, 11 and 12, run alone | 7 files, 72 tests, all passed |

The skipped files are the ones that need what a sandbox withholds (the terminal, Seatbelt, disk images); they run on the owner's machine and in CI. `bun run package` was not run.

## The acceptance lines

| # | Line | Evidence | Verdict |
| --- | --- | --- | --- |
| 1 | One Realm named Iskios holds every former realm and every quest that had none; nothing lost or moved | Re-run: `latestStoreMigrations.test.ts` ("seeds Iskios as the only Realm and holds nothing else"), `store.test.ts` | **proven** on test stores; an upgrade of a real database was not tried |
| 2 | Switching Realms of one host changes sidebar, theme and Look with no reload, reconnect or lost draft, in all three apps | Re-run: `realmSwitching.test.ts` (the sidebar lists only that Realm's quests and Outposts; the lists come from the chosen host's client only), `themeReadability.test.ts`; the theme is reactive ([0031](../architecture-decision-record/0031-the-theme-is-reactive-so-a-realm-switch-recolors-the-app-at-once.md)) | **partly proven:** the rules hold; no test mounts the window, so "no reload, no lost draft" is **unproven** on all three apps |
| 3 | A Realm of an unreachable host opens no other host's content and offers a retry | [batch 2 record](2026-12-06-realm-sidebar-and-inbox.md), `realmSwitching.test.ts` (cards of other hosts dim only after a failed connection) | **proven** for the rules; the retry on a real failed host is **unproven** |
| 4 | An Outpost restores what was open in it, also after a restart | [batch 1 record](2026-12-05-three-columns.md): `outpostViews.test.ts`, `columnMemory.test.ts`, `columnMemoryEffects.test.ts` | **proven** in the store and effects; a restart of the real app is **unproven** |
| 5 | At most three panes; no split or quest pin; folds, notches, expand, and a fold survives a restart | [batch 1 record](2026-12-05-three-columns.md): both searches print nothing, `columnHost.test.ts`, `columnState.test.ts`, `columnNotches*.test.ts` | **proven** for the pure rules and the host; folding in a mounted window and after a restart is **unproven** (P3) |
| 6 | The Outposts view unfolds quests and errands; the Status view groups, hides exactly the hidden statuses, draws no dot | [batch 2 record](2026-12-06-realm-sidebar-and-inbox.md): `outpostTreeRules.test.ts`, `statusViewRules.test.ts`, `statusRows.test.ts` | **proven** in rules and the service; seen drawn: **unproven** |
| 7 | No `realm` identifier survives for an Outpost; old `#realm:` mentions still open their Outpost | Re-run, in two parts (below) | **proven** for the identifiers searched; the mention check proves the stored text is rewritten, not that a click opens the Outpost |
| 8 | A Realm's lore, connectors and default Companion stay in the Realm; deleting warns with exact counts; the last Realm stays | [batch 2 record](2026-12-06-realm-sidebar-and-inbox.md), `channelRealmScope.test.ts`, `realmLore.test.ts`, `realmDeletion.test.ts` ("The last Realm cannot be deleted.") | **proven** in tests |
| 9 | Archiving a Realm with its content, restoring it whole, the second step that erases it, and the last Realm | Re-run: `realmLifecycle.test.ts`, `realmEraseGuards.test.ts` (9 tests), `realmPlacement.test.ts`, `realmDeletion.test.ts` | **proven** on test stores; the Archive page drawn: **unproven** |
| 10 | A pinned Outpost is first on every device of the Realm; a chosen theme and Crest show at once | [batch 2 record](2026-12-06-realm-sidebar-and-inbox.md): `outpostTreeRules.test.ts`, `phoneChoices.test.ts`; [theme gallery](2026-12-08-theme-gallery.md) | the order is **proven** in rules; a pin seen from a second device and the theme at once on a real window are **unproven** |
| 11 | Quick open lists the current Realm's matches before the other Realms' and never searches another host | Re-run: `quickOpen.test.ts` (21 tests: "orders matches by the current Realm's quests, errands and Outposts, then other Realms, other hosts, and actions"; "matches other hosts by cached Realm name only and ignores host names") | **proven** in the ordering and matching; the owner's switch between two real Realms stays **unproven** |
| 12 | Every ready-made theme reaches 4.5:1 for text and 3:1 for icons and control borders | `themeReadability.test.ts` re-run; [added themes](2026-12-08-added-themes.md) | **proven** with the exceptions CHG-0988 names: on Iskios, Rosé Pine, Flexoki and Tokyo Night in the dark look, the accent ring of the Realm in use is under 3:1 against some surfaces |
| 13 | A Realm of a second paired host that needs the owner has its Crest carry the dot | [dot and Crests record](2026-12-08-dot-and-crests.md), [host dots](2026-12-08-host-dots.md): proven in markup and on a local relay | **partly proven:** two real computers were never tried |
| 14 | At each width the table's sidebar and columns are shown, none under 380 px | [batch 1 record](2026-12-05-three-columns.md): `columnPlan.test.ts`, `columnPlanInvariants.test.ts` over every width from 820 to 2200 px | **proven** for the plan; the drawn window is **unproven** |

### Line 7 in two parts

The batch 1 check of 2026-12-01 ([record](2026-12-01-outpost-rename-batch1.md)) searched `git grep -ni "realm"` and found 0 matches. It cannot be run as it stands any more: `Realm` is now a real term of the code (`realmId`, `RealmSidebar`, the table `realm_archived_quests` of the new Realm's archive), so the search returns thousands of lines. What can be asked now is whether any name for the old meaning is left:

1. `git grep -n -F` of `connector_choices_realm`, `realmSlug`, `RealmSlug`, `kind: "realm"` and `#realm:` over `packages` and `apps`, outside the migrations, their tests and the vendored files, prints nothing. (`realm_archived_quests` does match, in `work/realmLifecycle.ts`; it is the new Realm's own table, with a `realm_id`.)
2. `latestStoreMigrations.test.ts` seeds stored messages and suggestions holding `#realm:w1` and checks that migration `0084` turns them into `#outpost:w1`, leaving a `#realm:` glued to a word alone.

A reading by eye of every `realm` identifier was not done, so the verdict is for the names searched.

## What this does not show

- Nothing was drawn: no window, no Android, no second computer. The live checks stand as the owner's lists in the batch records: [batch 1](2026-12-05-three-columns.md), [batch 2](2026-12-06-realm-sidebar-and-inbox.md), [batch 3](2026-12-07-outpost-main-conversation.md), [batches 4 and 5](2026-12-08-themes-and-crests.md) and [the dot and the Crests](2026-12-08-dot-and-crests.md).
- The owner's one live check named by task 59, switching between two Realms with Quick open listing the current Realm first, was not made.
- `bun run package` and the package launch check were not run.
- The 500 Crests are in the repository since CHG-0992; their look is the owner's judgment.

## Reproduce

```sh
bun install --frozen-lockfile
bun run typecheck
bunx biome check .
bun run test
git grep -n -F -e connector_choices_realm -e realmSlug -e RealmSlug -e '#realm:' -- packages apps \
  ':(exclude)packages/service/src/core/*StoreMigrations.ts' ':(exclude)packages/service/test/core/*' ':(exclude)packages/service/vendor/*'
```
