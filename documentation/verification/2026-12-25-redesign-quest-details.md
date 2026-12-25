# Proof: a quest's page says where it stands and what it knows (CHG-1075)

- **Verdict:** proven for the behaviour below; the look awaits the owner.
- **Work:** `6ac23d7`..working tree on `iterate/redesign-quest-details`
- **Agreement:** [thread panel](../capabilities/thread-panel/specifications.md), [mission tracking](../capabilities/mission-tracking/specifications.md) and [conversation panes](../capabilities/conversation-panes/specifications.md), CHG-1075; [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 7, and the approved mockups of the quest details, wide and on a phone.
- **Environment:** Linux cloud container, Bun, Electron under xvfb with `apps/desktop` built and the Expo web server, the demo seed and demo harness (never committed). A phone is a 400x860 mobile viewport of the same window, not a device.
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The panel stands as Briefing, What it knows, Context used, Companions, Spending, and does not repeat a plain quest's name | specification, mockup | proven |
| C2 | The briefing shows, the Journal row counts its entries, and pressing the card opens the journal | specification | proven |
| C3 | The rows say the folder, the lore, the outpost, how many tools are on and which connectors | specification | proven |
| C4 | Skills and tools opens both lists, with a way back | specification | proven |
| C5 | The context card gives the tokens, the share and each part | specification | proven |
| C6 | Rename quest, in the header's menu, renames the quest | diff | proven |
| C7 | Schedule as a Ritual still opens the Ritual form | existing behaviour | proven (live and test) |
| C8 | On a phone the panel is headed Details with the quest's name and a Back button | mockup | proven |
| C9 | An errand's panel names the errand and its quest, shows the outpost and cannot move it | specification, review | proven |
| C10 | A missing folder is named, a connector still to connect says so and comes first, a failed journal read says why | review finding | proven (test) |
| C11 | A Ritual is named in its panel, where it is renamed, and not from the menu; the dialog's form stays on a refusal and closes on a rename | specification, diff | proven (test) |
| C12 | How it looks | redesign goal | awaiting human judgment |

## Evidence

- **Live checks** ([script](2026-12-25-redesign-quest-details/live-checks.py), 9 checks over Electron's debugging port, exit 1 on a failure or an unexpected console error): C1 to C9. All pass on the end state, with no unexpected console error.
- **Shown able to fail:** with `apps/app/src` as of `6ac23d7` in the running app, all nine fail. For C7 that failure is an earlier check's leftovers, not the behaviour (the old panel offered it as a row of the same name): its test is what can fail.
- **Tests** (`questPanelRules.test.ts`, `questPanel.test.ts`, `renameQuestForm.test.ts`, `questActionRules.test.ts`, `labels.test.ts`): C3, C7, C10, C11. [27 mutations](2026-12-25-redesign-quest-details/mutations.py), each broken alone in a scratch worktree, all caught.
- **Reproduced:** a second agent reran the 9 live checks, the 16 mutations of that time, the app tests, the Electron suite, typecheck, lint and the build, with the same results; it did not rerun the run on `6ac23d7`. It broke 9 further things that no test saw, all in the drawing: `questPanel.test.ts`, `renameQuestForm.test.ts`, 11 mutations, a stricter connectors check and a stricter errand check answer them, run by the author only.
- **Pictures:** [the panel wide, on a phone, on an errand and in dark](2026-12-25-redesign-quest-details/screens.jpg).

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 715 files and 5739 tests pass; 5 files and 64 tests skipped |
| App tests after the last added checks | `node node_modules/vitest/vitest.mjs run apps/app/test` | 327 files and 2476 tests pass; 4 skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | 6 warnings, 1 info, as before the work |
| Build | `cd apps/desktop && bun run build` | pass |

## Review

A fresh reviewer read the first version and found no action lost. Fixed: the Errands tab gave no count; a missing folder lost its name; errands and Rituals no longer named their outpost; Restore errand stood indented; the briefing card did not say it opens the journal, and drew a failed read as ordinary text; the specification's words for three connectors and a connector still to connect; dead labels; two sets of the same card styles; an import past a folder's index; the rename sent from two places.

From the reproduction: a connector still to connect hid behind "and 2 more"; the specification still gave the Outpost row to a plain quest only and said "Folder missing".

Kept: the quest's line of state and counts left the panel (the header and the tabs say them), and the Skills and tools row counts tools only, as the mockup does.

## Not proven

- C12: the pictures are for the owner.
- The rename dialog's frame is not mounted by a test (the page stand-in draws no Modal): its form is, and the live check opens the dialog.
- The Errands tab's count shows only where a pane keeps that tab (the single conversation and the inbox preview); no check reads it there.
- In a column near 370 pixels the header's state overlaps Done. It dates from CHG-1073 and is fixed separately.
- Not run: an Android or iOS device, the packaged app, a real harness, a screen reader, a paired host, a Ritual's panel in the running app.

## Reproduce

```sh
git checkout <this commit> && bun install
node node_modules/vitest/vitest.mjs run apps/app/test
# mutations, in a scratch worktree with its own bun install
python3 documentation/verification/2026-12-25-redesign-quest-details/mutations.py <worktree>
# live checks, with the app on port 9377 (documentation/readme/recording runs it; the script's header says what the
# seed must hold. The recording's demo harness patch no longer applies cleanly: re-apply its hunks by hand.)
python3 documentation/verification/2026-12-25-redesign-quest-details/live-checks.py
```

## New files

Under `apps/app/src`: `conversation/contextCard.tsx`, `quests/briefingCard.tsx`, `quests/outpostPanel.tsx`, `quests/panelRows.tsx`, `quests/panelStyles.ts`, `quests/questPanelRules.ts`, `quests/renameQuestDialog.tsx`, `quests/useRenameQuest.ts`. Under `apps/app/test`: `quests/questPanelRules.test.ts`, `quests/questPanel.test.ts`, `quests/renameQuestForm.test.ts`. Beside this proof: its scripts and picture.
