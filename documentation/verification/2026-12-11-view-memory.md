# Proof: one errand memory, one way to start a quest (architecture batch 6)

The wide window and the phone keep each quest's errand by one rule (`shell/errandMemory.ts`) and record recently opened quests by one hook, a quest is started and opened through one path (`shell/useStartAndOpenQuest.ts`), and stored JSON is read in one place (`foundation/storedJson.ts`).

- **Date:** 2026-12-11
- **Starting commit:** `fa29163b` (batch 5's merge, pull request 43); the work was first built on batch 5's tip and rebased
- **End state:** the commit that last changes this record
- **Agreement:** CHG-1011, CHG-1012; candidates 7 and 13 of the [architecture audit](../architecture-audit/architecture-audit-2026-12-09-1619.html); the owner's choice of 2026-12-11 that both windows open a quest, not its last errand
- **Environment:** macOS (Darwin 25.6.0), the app's tests with fake hosts and a memory store
- **Overall verdict:** proven by tests. The live app was not run.

## Claims

Each claim is shown able to fail by a mutation of the end state; the count is the number of the 2,164 app tests that then fail.

| | Claim | Mutation | Failing | Verdict |
| --- | --- | --- | --- | --- |
| C1 | In the wide window, going back from an errand to its quest forgets the errand | `forget` | 1 | proven |
| C2 | Opening the quest again still brings its errand back | `reopen` | 1 | proven |
| C3 | Nothing forgets an errand while the quest's read has not arrived | `unloaded` | 3 | proven |
| C4 | An archived errand is not brought back, in either window | `archived` | 3 | proven |
| C5 | The phone forgets an errand once its owner is back at the quest | `phone-forget` | 3 | proven |
| C6 | Each quest the window opens goes on the host's recents | `recent` | 3 | proven |
| C7 | A start asked while one is on its way is dropped | `one-start` | 1 | proven |
| C8 | A refused start shows the host's reason | `refusal` | 2 | proven |
| C9 | Damaged stored text reads as nothing stored | `json` | 6 | proven |
| C10 | Showing the quest already open counts no new opening | `same-quest` | 3 | proven |

## Evidence

[`reproduce.sh`](2026-12-11-view-memory/reproduce.sh) runs every check; [`mutate.py`](2026-12-11-view-memory/mutate.py) holds the mutations.

- **The visible change (C1):** its test failed on the code before the change; C2 and C3 passed there and guard the way it was made.
- **One errand memory:** `columns/columnMemory.ts` and `usePhoneViews.ts` both call `errandsKeptOf` and `restoredErrandOf`; `useColumnMemory.ts` is 243 lines, from 291.
- **One start path:** Home, Quick open and the Chronicler and quest headers go through `useStartAndOpenQuest`; `useStartQuest` is built on it.
- **Reviews:** a fresh agent reviewed the change against the repository's standards and against the old behavior, traced every way the wide window's open errand becomes none, and found no regression. Its three standards findings are fixed.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | 5,406 passed (batch 5 record) | 657 files passed, 4 skipped; 5,417 tests passed, 28 skipped |
| Types | `bun run typecheck` | no errors | no errors |
| Lint | `bunx biome check .` | 6 warnings, 1 info | 6 warnings, 1 info |

## Not proven

- Nothing was run in the live app.
- The recents rule is now one: a quest is recorded when its id or its opening count differs from the last one recorded. The wide window used to look at the count alone, so a quest opened under an equal count in another Realm was missed.
- Stepping back through the errand list's notch in the wide window forgets the errand too, as any step back to the quest does.
- The audit's candidate 13 is met in part. `onOpenMission` and `onOpenThread` are still passed down by props in 40 files, because each screen gives them its own meaning (a target, an origin, a column's own opening); a verb set both shells share would change those screens. Other navigation events are still written out where they are sent.
- Seven stored values read by other modules (themes, Android updates, pairings, Realm cards, comments, phone switches, island widths) keep their own readers: some tell a refused read from an empty store.

## Reproduce

From the repository root:

```sh
git worktree add --detach .worktrees/batch-6-proof HEAD
cd .worktrees/batch-6-proof
sh .agents/worktree-setup.sh
sh documentation/verification/2026-12-11-view-memory/reproduce.sh
```

## Reproduction

Run on 2026-12-11 with `reproduce.sh` in a fresh worktree of the end state's code, and again on 2026-12-13 after the rebase, with the script also stopping on a failing unbroken run; both gave the figures above. The script was not rerun by a second agent.

## New files

`mutate.py` and `reproduce.sh` beside this record; the tests are committed with the work.
