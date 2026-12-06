# Three columns, batch 1 of the Realm interface revision (task 16) · 2026-12-05

Branch `iterate/realm-columns` at `2585ec07` (the tree this record was written on; only documents changed after it), macOS 26.6.2, Bun 1.4.3, in a thread's sandbox.
Scope: tasks 60, 61, 04 to 13, 62, 63 (with 01, 02, 03, 14, 15 of the first increment), the two reviews of the batch and the three fixes that applied them (A `29eaa17d`, B `bd53e3ae`, C `2585ec07`).
The owner's acceptance is not given here. Nothing below was run in a window: no agent ran the live app, and `bun run package` was not run.

## What was run

Run by the top thread of the quest on `2585ec07`, in a sandbox whose temp folder holds a space, and again by this thread on the same tree, in a sandbox whose temp folder does not:

| # | Command | Result | Can the check fail |
| --- | --- | --- | --- |
| 1 | `bun run typecheck` | exit 0 in 7 of 7 workspaces, both runs | Any workspace exits non-zero |
| 2 | `bun run test` | exit 0, both runs: 578 test files passed, 7 skipped (585); 4,942 tests passed, 80 skipped (5,022) | Any test fails |
| 3 | `bunx biome check .` | exit 0, both runs: 6 warnings and 1 info, all present before the batch (`noImportantStyles` in `documentation/architecture-audit/*.html`, `useIndexOf` in `apps/app/src/ui/radioKeys.ts`) | Any error |
| 4 | `GIT_CONFIG_VALUE_0= git grep -n "arrangement/\|from \"./arrangement\"\|splitDown\|pendingPaneSplit\|reopenPaneCount" -- apps` (task 13's check) and `git grep -n "PinQuest\|pinQuest\|pinActionOf\|PinnedSection" -- apps packages` (task 12's) | Both print nothing (exit 1), run by this thread | A name survives |

The 80 skipped tests are the ones a thread's sandbox cannot run (they need a terminal, Seatbelt, a disk image or the process table; a freer sandbox skips 28); none is in this batch's area.
Each task's own checks ran in its errand when it was built, and each was verified again by the top thread (journal entries 4 to 32 of the quest "Three columns batch 1"); they are not rerun here apart from the three commands above.

## Rules of Folding and notches

The evidence is the specifications review of `ee97ff47` (code and tests read there), the three fix reports, and the checks above; this thread confirmed that every file named exists and that the suite passes, and did not re-read each test.
CHECKED means a pure rule or a static render in a test proves it, and the test fails when the rule is broken. UNPROVEN means it needs the live app, or no test mounts it (the drawing components cannot be mounted in a test: react-native-web host elements fail there, so effects are tested through probes and drawing through primed static renders).
Paths are under `apps/app/src/shell/columns/` (code) and `apps/app/test/shell/` (tests); a code path that starts with `shell/` is one folder up.

| # | Rule | Code and tests | Verdict |
| --- | --- | --- | --- |
| 1 | Expand and Fold on each head while two or more columns show; a folded column takes no room | `columnPlan.ts`, `columnState.ts`, `useColumnGestures.ts`; `columnPlan.test.ts`, `columnState.test.ts`, `columnHostResizing.test.ts` | CHECKED; how it looks UNPROVEN |
| 2 | A folded or given-way column with a shown column after it is a left notch of that column | `columnNotches.ts`; `columnNotches.test.ts`, `columnNotchesInvariants.test.ts` | CHECKED; the notch drawn across the gap UNPROVEN |
| 3 | The last shown column carries the right notches: channel New quest and Quests, quest with an open quest Errands, quest list and errand panel none, no New errand notch | `columnNotches.ts`; `columnNotches.test.ts`, `columnNotchesInvariants.test.ts` | CHECKED; flush on the column's edge UNPROVEN |
| 4 | Quests and Errands open their panel on its list; their dot shows the most urgent active quest of the Outpost, or errand of the quest | `columnNotches.ts`, `childStatus.ts`; `columnNotchesQuests.test.ts` (the Outpost's own quests only, Rituals left out, Borderlands by no Outpost), `columnHostNotches.test.ts` | CHECKED |
| 5 | New quest starts a quest and opens it | `shell/useStartQuest.ts`, `useColumnGestures.ts` | UNPROVEN (an effect with a live service) |
| 6 | A folded column with nothing shown after it has no notch of its own and comes back through the list notch or its panel's button | `columnNotches.ts`, `columnState.ts` (`toggledColumn`); `columnNotches.test.ts`, `columnState.test.ts` | CHECKED |
| 7 | The errand panel is the last column, so folding it closes it for every quest; it keeps Fold and close | `columnState.ts`; `columnState.test.ts` | CHECKED |
| 8 | Folding the quest panel leaves the errand panel beside the channel; closing it takes the errand panel with it | `columnState.ts`; `columnState.test.ts` | CHECKED |
| 9 | At least one column is shown; a lone column has no Fold; closing the quest panel brings a folded channel back | `columnState.ts`, `columnPlan.ts`; `columnState.test.ts`, `columnPlanInvariants.test.ts` | CHECKED |
| 10 | The quest-panel button and the errand panel's button read Hide or Show and bring the column back as left | `columnState.ts` (`toggledColumn`), `useChannelChrome.tsx`, `errandPanelButton.ts`; `columnState.test.ts` | CHECKED for the state; the labels in the live window UNPROVEN |
| 11 | Opening a quest unfolds the quest panel; opening an errand brings the errand panel, and the quest panel when it was closed; a folded quest panel stays folded; opening the open errand again brings a closed errand panel back (fix A4) | `columnHostRules.ts`, `columnState.ts`, `shell/location.ts`; `columnOpenings.test.ts`, `locationErrands.test.ts`, `columnMemoryEffects.test.ts` | CHECKED |
| 12 | Anything that points at the channel unfolds it; pressing an Outpost reopens it as left without unfolding a folded channel | `columnMemory.ts` (`openedColumnsOf`); `columnMemory.test.ts`, `columnOpenings.test.ts` | CHECKED |
| 13 | Opening or switching quests and errands never folds or unfolds the channel | `columnState.ts`; `columnState.test.ts` | CHECKED |
| 14 | From 1170 px three columns fit; from 820 to 1170 px two do, the channel and the panel brought back last; the quest's notch leads back from the errand panel, the Errands notch and the errand button the other way | `columnPlan.ts`, `columnNotches.ts`; `columnPlan.test.ts`, `columnPlanInvariants.test.ts`, `columnNotches.test.ts` | CHECKED; the way back felt in the window UNPROVEN |
| 15 | A folded channel leaves its place, so the quest and errand panels stand side by side from 820 px | `columnPlan.ts`; `columnPlan.test.ts` | CHECKED |
| 16 | A given-way column comes back when the window widens; below 820 px and on the phone nothing folds | the plan is a function of the width (`columnPlan.ts`); below 820 px the narrow shell is used, untouched | CHECKED for the plan; a live resize UNPROVEN |
| 17 | Expand gives one column all the room, the sidebar stays; Shrink stands in place of Expand and Fold, close stays; the columns before become left notches, those after none | `columnPlan.ts`, `columnNotches.ts`, `columnHost.tsx`; `columnHostResizing.test.ts`, `columnNotches.test.ts` | CHECKED |
| 18 | Shrink, a notch, a Show button, an opening, an Outpost switch or Escape ends Expand; folds stay; Expand is not remembered | `columnState.ts`, `columnMemory.ts` (`columnStateOfView`), `useColumnFocus.ts`; `columnState.test.ts`, `columnMemory.test.ts`, `useColumnEscape.test.ts` | CHECKED |
| 19 | Columns resize by dragging the edge between them; Equal widths forgets the dragged widths and leaves folds | `columnShares.ts`, `useColumnShares.ts`, `columnResizer.tsx`; `columnShares.test.ts`, `columnHostResizing.test.ts` | CHECKED for the widths and the markup; the drag itself UNPROVEN |
| 20 | Each Outpost and the Borderlands remember folds, quest panel shown or closed and the panel brought back last, also after a restart; the errand panel is one device value; another quest opens unfolded | `shell/outpostViews.ts`, `columnMemory.ts`, `useColumnMemory.ts`; `outpostViews.test.ts`, `columnMemory.test.ts`, `columnMemoryEffects.test.ts` (a restart keeps the saved quest; a moved quest is dropped; a press before the listing loads keeps it) | CHECKED for the store and the effects through probes; a real restart UNPROVEN |
| 21 | Tab order: a column's left notches before its content, its right notches after | `columnFocus.ts`; `columnHostKeyboard.test.ts`, `columnFocus.test.ts` | CHECKED in the markup order; a Tab walk UNPROVEN |
| 22 | After a fold or a close focus moves to what brings the column back; after Shrink or Escape to the Expand button of the column that was expanded | `columnFocus.ts`, `useColumnFocus.ts`; `columnFocus.test.ts`, `useColumnFocus.test.ts` | CHECKED for the rules and the page side through probes; real focus UNPROVEN |
| 23 | Escape ends Expand and does nothing else; it does not go back to a list; it never takes an Escape an input, a menu, the terminal or an earlier handler used | `useColumnFocus.ts`; `useColumnEscape.test.ts`, `columnFocus.test.ts` | CHECKED; Escape typed in a real composer or terminal UNPROVEN |

## Acceptance 4, 5 and 14, and the blueprint's Proofs

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| 4 | Pressing an Outpost restores what was open in it, also after a restart | `outpostViews.test.ts` (save, reload from a fresh store), `columnMemory.test.ts`, `columnMemoryEffects.test.ts` (the Outpost the window opens on keeps its quest across the start-up save; a press restores only a quest still in that Outpost) | CHECKED in the store and the effects; a restart of the real app UNPROVEN |
| 5 | At most three panes; no control splits or pins a quest; switching quests keeps the channel and switching errands keeps the quest's conversation; each column folds, comes back, gives way and expands; at least one shown; folds survive a restart | The two `git grep` checks print nothing; `columnHost.test.ts` (the text typed in the channel's composer survives a quest switch, the quest's composer an errand switch); rules 1 to 23 above | CHECKED for splits, pins, the switches and the rules; folds across a real restart UNPROVEN |
| 14 | At each width the sidebar and columns the table names are shown, none under 380 px | `columnPlan.test.ts`, `columnPlanInvariants.test.ts`: every width from 820 to 2200 px, each Islands gap and Flat, each fold | CHECKED |
| P1 | Column plan over every width | as acceptance 14 | CHECKED |
| P2 | Column state and notches, pure | `columnState.test.ts`, `columnNotches.test.ts`, `columnNotchesInvariants.test.ts` | CHECKED |
| P3 | A mounted window: fold, press the notch, expand and Escape keep the drafts; a fold survives a restart | no test mounts the drawing components | UNPROVEN |
| P4 | A mounted window: switching quests keeps the channel and its draft, switching errands keeps the quest's | `columnHost.test.ts` | CHECKED |
| P5 | Outpost views: save, reload, a vanished quest or errand is dropped | `outpostViews.test.ts`, `columnMemory.test.ts` | CHECKED |
| P6 | A search finds no `arrangement`, `splitDown`, `PinQuest` or `pendingPaneSplit`; the phone's tests pass without the sheet and Pins | the two `git grep` checks; the whole suite, `usePhoneViews.test.ts` | CHECKED |
| P7 | `check-package.ts` looks for the text the new window shows (Borderlands, Outposts) and a package check runs | the script was changed in task 09; `bun run package` was not run | UNPROVEN |
| P8 | Owner: three columns at 1200 px, at 1440 px, on a wide screen and under 1170 px; folding, notches, Expand | the live checks below | UNPROVEN |

## The two reviews and what became of their findings

Specifications review of `ee97ff47` (6 findings):

| # | Finding | Outcome |
| --- | --- | --- |
| 1 | A restart erases the saved quest of the Outpost the window opens on | Fixed in A `29eaa17d`: a place keeps its saved quest until the window opens or closes one, or the Outpost is pressed (`columnMemoryEffects.test.ts`) |
| 2 | The tucked sidebar (1170 to 1400 px) has no button, and Cmd+B flips the hidden rail unseen | Fixed in part in B `bd53e3ae`: below 1400 px Cmd+B opens and closes the floating sidebar and leaves the hidden flag alone (`sidebarHotkeyRules.test.ts`, `useSidebarOverlayToggle.test.ts`). The top bar's toggle stays in batch 2 (blueprint), so a touch screen below 1400 px still has only the screen edge |
| 3 | The docked rail's hidden state does not re-render the host | Fixed in B: `shell/railStore.ts`, written by the wide shell and subscribed to by the host (`railStore.test.ts`, `useColumnPlan.test.ts`) |
| 4 | The Quests notch dot and the channel's own mark count every quest of the host | Fixed in A: only the Outpost's own quests count (`columnNotchesQuests.test.ts`) |
| 5 | A press can send the owner to another Outpost, by a quest that was moved | Fixed in A: a press restores only a quest still listed in that Outpost (`columnMemoryEffects.test.ts`) |
| 6 | Opening the already-open errand does not bring a closed errand panel back | Fixed in A: a thread event bumps `errandOpenCount` (`columnOpenings.test.ts`, `locationErrands.test.ts`) |
| minor | Stale comment in `columnHost.tsx`; `columnHost.tsx` at 436 lines | Fixed in A and in B (256 lines) |
| minor | An open errand archived while open has no Archived and Restore state | Not fixed: put to the owner, below |
| minor | The wide window keeps a quest's last errand after going back to the errand list, the phone clears it | Not fixed: put to the owner, below |

Standards review of `ee97ff47` (10 findings):

| # | Finding | Outcome |
| --- | --- | --- |
| 1 | The plan reads the rail's width and hidden state from storage in a memo that never re-runs | Fixed in B (the rail store, as specifications finding 3) |
| 2 | Dead drag and drop (`ui/conversationDrag*` and its wrappers) after the pane tree went | Fixed in C `2585ec07`: deleted, with the drag-only props |
| 3 | `columnHost.test.ts` at 594 lines | Fixed in C: split into `columnHost`, `columnHostNotches` and `columnHostMemory` tests with `test/fixtures/columnHostFixtures.ts`; the largest file of the host's tests is now 272 lines |
| 4 | `columnHost.tsx` past 256 lines; `questPanel.tsx` at 512 | `columnHost.tsx` fixed in B (256 lines, five hooks and components). Not fixed: `quests/questPanel.tsx` stays at the hard limit of 512 lines, which no change of the batch grows; `useColumnMemory.ts` is 259 lines |
| 5 | `undefined` assigned in new code | Fixed in C: `void 0` in `columnHost.tsx` and `useColumnGestures.ts` |
| 6 | `lastOutpost.ts` cannot tell a refused read from an empty one | Fixed in C: it writes nothing when its read is refused (`lastOutpost.test.ts`) |
| 7 | A ring between `topBar.tsx` and `columns/` | Fixed in B: `noDragRegion` moved to `shell/windowRegions.ts`; the top bar imports the column modules directly |
| 8 | Documentation drift (README, architecture, glossary, no breaking-changes line) | Fixed in the commit that carries this record: CHG-0974 to CHG-0976 |
| 9 | A gone quest or errand detected by the service's English text | Fixed in C: `useServiceQuery` exposes the error kind and the columns detect `NotFound` |
| 10 | Nits | Fixed in C: the `quickOpenEntries.ts` comment, `columnShares.ts` through `deviceStorage`, the columns index trimmed, `focusFirstOf` unexported, the import test renamed `importArrangementRecentsRules`. Not fixed, not in the fix plan: `columnResizer.tsx` repeats the `PanResponder` shape of `shell/edgeResizer.tsx`; `channelTabNamesOf`, `initialChannelTabOf` and `listFocusIdsOf` are exported for their tests only |

## Live checks for the owner

Merged from the specifications review's 14 checks and the live checks every task and fix report left. Throwaway data, in the development app (`OUTLORE_DATA_DIR="$(mktemp -d)" bun run dev`, outside a thread's sandbox, port 8081 free).

1. Windows at 1200 px (as it opens), 1440 px, on a wide screen and under 1170 px, and across 1400, 1170 and 820 px while resizing: the columns as the width table says, none squeezed under 380 px, the Islands gap tightening at 1200 px (about 15 px), the sidebar docked from 1400 px and tucked below it.
2. Cmd+B: from 1400 px it hides and shows the docked rail and the columns take or give back its room at once; below 1400 px it opens and closes the floating sidebar, which stays reachable.
3. In Islands and in Flat: fold and bring back each column; each right-edge notch (New quest starts a quest and opens it, Quests and Errands open their list), flush on the column's edge; a folded last column coming back through its list notch or its panel's button.
4. Under 1170 px: the channel and the panel opened last; the way from an errand back to the quest by its notch, and the other way by the Errands notch and the errand button.
5. Expand each column and leave it by Shrink, a notch, Show, an opening, an Outpost switch and Escape; Escape typed in a composer must not end it; focus lands on the Expand button of the column that was expanded.
6. Drag the edges, press Equal widths (and see that it does not crowd the errand button beside it in the top bar); restart: the widths are kept and nothing is expanded.
7. Restart: each Outpost's folds and last quest, the one the window opens on and one left earlier, and the errand panel as left.
8. A keyboard-only walk with Tab, Enter and Escape, including the focus after a fold or a close.
9. A draft typed in the channel, a quest and an errand survives switches, folds, notches and Expand.
10. A phone, and the window narrower than 820 px: open a quest and an errand, leave, reopen: the same errand; Back from errand to quest to channel; Quick open lists recents; no panes sheet.
11. Cmd+K on the desktop: no split hint, no Reopen action, the recent quests listed, those of the old layouts included after the first start.
12. A first start on clean data: the window opens on the Borderlands; no Quests or Errands tab and no New errand control anywhere in the wide window; the errand button's dot.
13. A device that had the old layouts: `outlore:arrangements-1` and `outlore:pane-weights-2` are gone after the first start, and its recents were carried over.
14. A quest's menus have no Pin; an Outpost can still be pinned; the sidebar has no Pinned section.
15. From tasks 14 and 15: Comment replaces Reply on a quest's message in the wide window, the channel keeps Reply; the New Ritual button names its Outpost (one tied to no folder included) and is absent on a phone.
16. `bun run package` and its launch check (needs approval outside the sandbox).

## Not run

The live app on any screen or phone; `bun run package` and its launch check; Windows and Linux; a packaged build; a release run.
No mutation check was run for this record.

## Questions for the owner

1. An errand archived while it is open has no Archived and Restore state in the errand column, where the quest column has one (blueprint States). Build it, or leave an archived errand to fall back to its list?
2. After the owner goes back from an open errand to the errand list, the wide window keeps that quest's last errand and the phone clears it. Which behavior does the owner want for both?
3. The blueprint's state "Open quest moved to another Outpost: the list, with a line naming the destination" cannot arise, because the channel follows the open quest. Remove the row from the blueprint and the specification, or build a different state?
4. The resizer between columns is pointer-only, with no keyboard path. No line of the specification requires one. Does the owner want a keyboard way to resize?
