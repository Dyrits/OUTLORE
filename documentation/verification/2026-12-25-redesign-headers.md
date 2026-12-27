# Proof: a column's header names the state, keeps Done in words and puts the rest in one menu (CHG-1073)

- **Verdict:** proven for the behaviour below; the look awaits the owner.
- **Work:** `50c4723`..working tree on `iterate/redesign-pages`
- **Agreement:** [conversation panes](../capabilities/conversation-panes/specifications.md), [thread tree](../capabilities/thread-tree/specifications.md) and [mission tracking](../capabilities/mission-tracking/specifications.md), CHG-1073; [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 7.
- **Environment:** Linux cloud container, Bun, Electron 45 under xvfb with `apps/desktop` built and the Expo web server, the demo seed and demo harness (never committed). A phone is a 400x860 mobile viewport of the same window, not a device.
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A wide header shows the thread's state, mark and word, after its title | specification | proven |
| C2 | Done is a button with its word, and still marks and unmarks | specification | proven |
| C3 | Archive or Delete, New quest and Send answers to the Outpost are in **⋯**, with no icon beside it | specification | proven |
| C4 | The menu's New quest starts one and its Delete removes an empty quest | specification | proven |
| C5 | The answers switch sends once, and a refusal is told in a sheet | review | proven (test) |
| C6 | A quest has no drawing before its title; an errand and a Ritual keep theirs | specification, review | proven (test) |
| C7 | A header with no action of its own draws no separator before the column's buttons | review finding | proven (test) |
| C8 | An Outpost's header shows its folder after its name | specification | proven |
| C9 | How it looks | redesign goal | awaiting human judgment |

## Evidence

- **Live checks** ([script](2026-12-25-redesign-headers/live-checks.py), 7 checks over Electron's debugging port, exit 1 on a failure): C1, C2, C3, C4, C8. All pass on the end state, with no console errors on the last run; react-native-web can log two "BackHandler is not supported on web" ones, which the script lets pass.
- **Shown able to fail:**
  - On `50c4723`, 6 of the 7 fail. "Done marks the quest and takes the mark back" passes there, since the behaviour is kept.
  - With `ending.start("Fulfilled")` replaced by `return`, that check fails.
- **Component tests** (`threadPaneHeader.test.ts`, `questActions.test.ts`): C1 to C7. [19 mutations](2026-12-25-redesign-headers/mutations.py), each broken alone in a scratch worktree, all caught. What each thread's menu holds is in `questActionRules.test.ts`.
- **Pictures:** [a column with its menu open, then the phone's top bar and menu](2026-12-25-redesign-headers/screens.jpg).
- **Reproduced:** a second agent reran the app tests (2432 then), typecheck, lint, build, the 10 mutations and the 7 live checks of that time, with the same results, and found the checks too weak: the badge could move before the title or lose its mark, a restored icon beside the menu, a dead Done or menu entry and a missing sheet all passed. The application code has not changed since; the stricter checks and the nine added mutations were run by the author only.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 710 files and 5703 tests pass; 5 files and 64 tests skipped |
| App tests after the added checks | `node node_modules/vitest/vitest.mjs run apps/app/test` | 320 files and 2435 tests pass; 4 skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | 6 warnings, 1 info, as before the work |
| Build | `cd apps/desktop && bun run build` | pass |

## Review

A fresh reviewer found no action lost or wired wrongly. Fixed: this proof was linked before it existed; the specification put the state before the title and listed New errand in the wide menu, where it never appears; an archived errand drew a separator with nothing before it; a Ritual lost its drawing; the successful flip of the answers switch had no test left; stale comments; `DoneButton` moved to its own file. Accepted: a failed switch opens a sheet, since the menu is closed by then; the **⋯** button reports no expanded state, as on the phone.

## Not proven

- C9: the pictures are for the owner.
- A long title is still cut short in a column about 560px wide, as before the work.
- Seen in the same narrow column, unchanged here: a Companions row squeezes its model's name out. Batch 7's second part takes Companions.
- The older [phone quest live checks](2026-12-25-redesign-phone-quest/live-checks.py) expect an "Archive quest" button in a wide header and would now fail there. They record what CHG-1069 did.
- Not run: an Android or iOS device, the packaged app, a real harness, a screen reader, a paired host.

## Reproduce

```sh
git checkout <this commit> && bun install
node node_modules/vitest/vitest.mjs run apps/app/test
# mutations, in a scratch worktree with its own bun install
python3 documentation/verification/2026-12-25-redesign-headers/mutations.py <worktree>
# live checks, with the app on port 9377 (documentation/readme/recording runs it; the script's header says what the
# seed must hold. The recording's demo harness patch no longer applies cleanly: re-apply its hunks by hand.)
python3 documentation/verification/2026-12-25-redesign-headers/live-checks.py
```
