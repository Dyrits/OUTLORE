# Proof: an Outpost's quests and Rituals are lists of rows (CHG-1074)

- **Verdict:** proven for the behaviour below; the look awaits the owner.
- **Work:** `d469492`..working tree on `iterate/redesign-quest-pages`
- **Agreement:** [conversation panes](../capabilities/conversation-panes/specifications.md), [realm workspaces](../capabilities/realm-workspaces/specifications.md) and [rituals](../capabilities/rituals/specifications.md), CHG-1074; [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 7, and the approved mockup of the two lists.
- **Environment:** Linux cloud container, Bun, Electron under xvfb with `apps/desktop` built and the Expo web server, the demo seed and demo harness (never committed). A phone is a 400x860 mobile viewport of the same window, not a device.
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The Quests tab, wide windows included, lists the Outpost's quests under how they stand, with their number after its name | specification, mockup | proven |
| C2 | The search narrows by title and says when nothing matches | specification | proven |
| C3 | New quest opens an empty quest, tinted in the list, and its menu deletes it | specification | proven |
| C4 | A row's menu marks a quest done and not done | specification | proven |
| C5 | Ending a quest at work asks under its row, and keeps asking when the quest moves to another group | review finding | proven (test) |
| C6 | A Ritual's row reads its schedule, its last run and whether it needs the owner, and switches it on and off | specification, review | proven |
| C7 | Run now starts a run from the row | specification | proven |
| C8 | A Ritual of an archived Outpost neither runs nor switches and says why; refusals and unread Rituals say why | specification, review | proven (test) |
| C9 | On a phone and in a narrow column, Run now and the switch stand under the name; a phone offers no New Ritual | specification, review | proven |
| C10 | The phone's tab bar draws the selected name whole and holds no blank room | diff, review finding | proven |
| C11 | How it looks | redesign goal | awaiting human judgment |

## Evidence

- **Live checks** ([script](2026-12-25-redesign-quest-pages/live-checks.py), 10 checks over Electron's debugging port, exit 1 on a failure): C1 to C4, C6, C7, C9, C10. All pass on the end state, with no unexpected console error.
- **Shown able to fail:** on `d469492`, the nine checks of behaviour fail: there is no Quests tab on a wide window, the phone's lists have no search field, and the tab bar draws `Rituals` 49 wide where it reads 49.45. The console check passes on both.
- **Component and rule tests** (`channelQuests.test.ts`, `channelRituals.test.ts`, `channelListRules.test.ts`): C1 to C9. [42 mutations](2026-12-25-redesign-quest-pages/mutations.py), each broken alone in a scratch worktree, all caught by the author's last run.
- **Pictures:** [the two lists, wide and on a phone](2026-12-25-redesign-quest-pages/screens.jpg).
- **Reproduced:** a second agent reran the 10 live checks, the app tests (2457 then), typecheck, lint and the 27 mutations of that time, with the same results; it did not rerun the run on `d469492`, the Electron suite or the build. It found the tests much too weak (28 of its 29 further breakages passed them, C5's test among them). The application code has since changed by one import path only; the five added tests and fifteen added mutations were run by the author only.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 714 files and 5726 tests pass; 5 files and 64 tests skipped |
| App tests after the last added checks | `node node_modules/vitest/vitest.mjs run apps/app/test` | 324 files and 2462 tests pass; 4 skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | 6 warnings, 1 info, as before the work |
| Build | `cd apps/desktop && bun run build` | pass |

## Review

A fresh reviewer read the first version. Fixed: the groups were four where the specification said three, and the last read Done; a Ritual waiting on the owner was no longer marked; in a narrow column a Ritual's name vanished behind its controls; the tab-name fix widened the phone's tab bar into blank room; a pending question vanished when its quest changed group; stale specification lines; a healthy Ritual drew a disc where the mockup draws a ring; the search field stood taller than its button; disabled switches gave no reason; a phone cut off a run's age; row errors sat flush with the card; every button read "Run now"; `ui` imported from `shell`; module mocks in the new test; an oversized test file; small type, comment, dead code and duplication points.

## Not proven

- C11: the pictures are for the owner.
- Proven live only, as the page stand-in opens no menu, measures nothing and draws no icon: the count the pane gives its tab, the tab-name measure, and a list measuring its own width. No check reads a row's state mark on screen.
- Text typed in the search is lost when the panes are built again.
- Not run: an Android or iOS device, the packaged app, a real harness, a screen reader, a paired host.

## Reproduce

```sh
git checkout <this commit> && bun install
node node_modules/vitest/vitest.mjs run apps/app/test
# mutations, in a scratch worktree with its own bun install
python3 documentation/verification/2026-12-25-redesign-quest-pages/mutations.py <worktree>
# live checks, with the app on port 9377 (documentation/readme/recording runs it; the script's header says what the
# seed must hold. The recording's demo harness patch no longer applies cleanly: re-apply its hunks by hand.)
python3 documentation/verification/2026-12-25-redesign-quest-pages/live-checks.py
```

## New files

Under `apps/app/src/shell`: `channelListRules.ts`, `channelListStyles.ts`, `channelRituals.tsx`, `groupedList.tsx`, `searchField.tsx`. Under `apps/app/test`: `shell/channelQuests.test.ts`, `shell/channelRituals.test.ts`, `shell/channelListRules.test.ts`, `fixtures/channelListHost.ts`. Beside this proof: its scripts and picture.
