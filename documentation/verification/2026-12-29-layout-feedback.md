# Proof: the owner's feedback on the simpler layout (CHG-1090)

- **Verdict:** not proven (every behavior with a check is proven; looks await the owner, and five behaviors have no check)
- **Work:** working tree on `67d99af3` (branch `iterate/panel-tabs`)
- **Agreement:** the owner's feedback of 2026-12-29 on 0.4.4-Experimental, as recorded in the [changelog](../changelog/0.4.5-Experimental.md) and the specifications it updates
- **Environment:** Linux 6.18 cloud container, Node 22.24.0, Bun 1.4.5, Electron 45.5.0. Desktop app under xvfb on CDP 9377 with the fake harness (`documentation/readme/recording/demo-harness.patch`, applied by hand for the build and not committed), serving the Expo web app from `CI=1 bunx expo start --web --port 8123 --clear`. Data: the Realm "Iskios", an Outpost "storefront" with the quests "Fix checkout rounding" and "Release 2.4", three lore entries.
- **Date:** 2026-12-29

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The panel's plus lists tabs to add, and an added tab closes from its cross | "a tab for each thing", "the + should open a menu" | proven |
| C2 | The composer's model button opens a menu of Companions and models there, without opening a tab | "keep it apart, select a model or a companion directly below" | proven |
| C3 | The menu reaches the conversation's Companions view, and the button leaves it | diff, after review | proven |
| C4 | The sidebar is headed Outlore, holds Companions, and its foot lists the Realms | sidebar, Realm switch and Companions feedback | proven |
| C5 | A right click on an Outpost offers its actions, and an empty name cannot be saved | "right click action on the sidebar" | proven |
| C6 | A right click on a quest offers its actions | same | proven |
| C7 | A sidebar row answers the pointer | diff (flat sidebar) | proven |
| C8 | The Neutral theme draws a white panel on a grey ground | "more classic", chosen look "like a browser" | proven |
| C9 | Companions is a page of the sidebar and left the wide Workshop's menu | "Companions could be a menu in the sidebar" | proven |
| C10 | A narrowed window shows the companions in its Workshop, not under Inbox | diff, after review | proven |
| C11 | A lore entry opens in a panel with named details, and Escape closes it | Lore page feedback | proven |
| C12 | Reserves takes the width, with the plan limits beside the graph | "Reserves could take the full width" | proven |
| C13 | The connections list shows each service's logo | "Add real icons" | proven |
| C14 | A Realm on Iskios or One moves to Neutral, and any other theme is kept | diff (new default) | proven |
| C15 | Outlines keep the theme's light value unless increased contrast is asked | the "unclean" look | proven |
| C22 | The rule for leaving on archive counts the open quest's Outpost, else the shown channel (tested as a rule, not driven in the app) | diff, after review | proven |
| C23 | The rule for a resize moves no companions from under an open quest (tested as a rule, not driven in the app) | diff, after review | proven |
| C16 | The sidebar, the pages, the panels and the logos look cleaner and closer to Claude Code | the whole feedback | awaiting human judgment |
| C17 | A right click on the Borderlands, and on a quest of the panel's or a narrow window's list, offers its actions | diff | unproven |
| C18 | A half-written edit of one lore entry is kept while another is open | diff, after review | unproven |
| C19 | An added panel tab keeps what it holds while another tab is shown | diff, after review | unproven |
| C20 | A narrow window and the phone show an opened lore entry's details under their names, and the new fill of the partial usage notice | diff | unproven |
| C21 | Choosing a Companion or a model in the menu changes who answers the next message | diff | unproven |

## Evidence

### C1 to C13: the running app

- **Check:** `python3 documentation/verification/2026-12-29-layout-feedback/live-checks.py`, one check per claim, each on a newly loaded window.
- **Shown able to fail:** mutation. `mutations.py live-a` (C1, C3, C4's heading and Realm list, C6, C7, C9, C11, C12, one logo of C13) and `mutations.py live-b` (C2, C5, C8's panel and ground, C10) each break the named behaviors in a separate worktree, which the app is then served from. Every named check failed, see [live-mutations.log](2026-12-29-layout-feedback/live-mutations.log). Under `live-b`, C3 also fails, as it goes through the menu that C2's break removes.
- **Result:** 13 of 13 passed, [live-checks.log](2026-12-29-layout-feedback/live-checks.log). One console error, "BackHandler is not supported on web", comes from the phone layout in C10's narrowed window.
- **Reproduced:** see [Reproduction](#reproduction).

### C14, C15, C22, C23, and the rules behind C1 to C13

- **Check:** the tests named in `mutations.py`; C14 is `packages/service/test/core/neutralThemeMigration.test.ts`, C15 `apps/app/test/foundation/readableTokens.test.ts`, C22 `apps/app/test/shell/realmSidebar/outpostContextRules.test.ts`, C23 `apps/app/test/shell/companionsPlaceRules.test.ts`.
- **Shown able to fail:** mutation. `mutations.py unit` runs each test, breaks its rule, and runs it again: 13 of 13 caught, [unit-mutations.log](2026-12-29-layout-feedback/unit-mutations.log).
- **Result:** every test passed before its mutation and in the full suite below.
- **Reproduced:** see [Reproduction](#reproduction).

### C16: looks

[screens.png](2026-12-29-layout-feedback/screens.png): the plus menu, the model menu, the order of use, the Realm menu, the Outpost and quest menus, the Companions page, the narrowed window, the lore panel, Reserves at 1920 px, the connections list.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run --exclude '.worktrees/**'` | not run | pass: 726 files (5 skipped), 5711 tests (64 skipped) |
| Typecheck | `npx --no-install tsc --noEmit -p tsconfig.json` in `apps/app`, `apps/desktop`, `packages/service` | not run | pass |
| Lint | `npx --no-install biome check apps packages` | not run | pass, one note in `ui/radioKeys.ts`, a file the work does not change |

## Not proven

- C16 needs the owner's eye.
- C17, C18, C19, C21: no check drives them. A live check for each, shown to fail on a broken copy, would prove them. C21's menu rules (which model is marked, a model alone having no backup) are tested in `editors/modelMenuRules.test.ts`.
- C20: the phone needs a device or an emulator, which this environment lacks.
- Not tried at all: a real harness, a packaged app, a screen reader, Android.

## Reproduce

```sh
ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run --exclude '.worktrees/**'
for d in apps/app apps/desktop packages/service; do (cd $d && npx --no-install tsc --noEmit -p tsconfig.json); done
npx --no-install biome check apps packages

# A copy of the end state to break. The packages are copied with cp -a, which keeps their links.
git diff HEAD > /tmp/end.patch
git worktree add --detach .worktrees/proof HEAD && git -C .worktrees/proof apply /tmp/end.patch
git ls-files --others --exclude-standard -z | xargs -0 -I{} cp --parents {} .worktrees/proof/
for f in node_modules apps/*/node_modules packages/*/node_modules; do mkdir -p .worktrees/proof/$(dirname $f); cp -a $f .worktrees/proof/$f; done
(cd .worktrees/proof && python3 documentation/verification/2026-12-29-layout-feedback/mutations.py unit)

# With the app running as under Environment:
python3 documentation/verification/2026-12-29-layout-feedback/live-checks.py
# Then in the copy, `mutations.py live-a`, restart the Expo server from the copy's apps/app, run live-checks.py again;
# the same with `live-b` in a second fresh copy.
```

## Reproduction

A second agent, which had not seen the implementation, reran the proof from the same container, against the same running app.

- First run (C1 to C15, before the review's last six fixes): everything matched, including the full suite, typecheck and lint. It found three checks asserting less than their claim (C4's Realm list, C8's ground, C13's one logo per service), which were then tightened.
- Second run, on the end state: live checks 13 of 13, `live-a` 4 of 13, `live-b` 8 of 13 and unit mutations 13 of 13, all as recorded. The full suite, typecheck and lint were not rerun; their end-state results are the author's.
- The app's build and data were not reproduced: the proof gives no commands for them.

## New files

`live-checks.py` and `mutations.py` in the sibling folder. New tests are part of the work: they are under `apps/app/test` and `packages/service/test`.

## Addendum: fixes from the review of pull request 107 (9bf3ea64)

| # | Claim | Verdict |
| --- | --- | --- |
| R1 | Reserves takes the whole width inside the wide Workshop too | proven: at 1920 px the plan limits sat under the graph at 313ee92b (x 553, y 696) and beside it after (x 1485, y 360), the app served from each |
| R2 | A rename on its way is not settled by typing the old name back | proven: `useRenameOutpost.test.ts` fails with the old order of the two checks |
| R3 | Antigravity's bars differ from Devin's and from unrecorded turns | proven: `usageColors.test.ts` fails with the old color |
| R4 | A lore edit saved while another entry is chosen closes its draft | unproven: nothing drives a save slow enough |
| R5 | The graph's column shrinks in a narrow Workshop, and the context gauge's tools part is visible in Neutral dark | unproven: no check drives them |

After the merge into `iterate/panel-tabs`: full test suite (727 files, 5714 tests), typecheck, Biome and `live-checks.py` (13 of 13) pass. Not reproduced by a second agent.

## Addendum: a lore save across entries (65bb0cb3)

| # | Claim | Verdict |
| --- | --- | --- |
| R6 | A save from the wide Lore panel is still pending when its entry comes back, and a second press sends nothing | proven: `loreList.test.ts` fails with the panel of 9bf3ea64 |
| R7 | A refusal that arrives while another entry has the panel shows when its entry comes back, with the typed text kept | proven: the same test file fails with the panel of 9bf3ea64 |
| R8 | An accepted save still closes the edit; this replaces R4's verdict | proven: the third test fails when the outcome no longer closes the draft (mutation in a scratch worktree) |

These are mounted-screen tests with a host that holds its answers; the running app was not driven. After the merge into `iterate/panel-tabs`: full test suite (729 files, 5718 tests), typecheck and Biome pass. Not reproduced by a second agent.

## Addendum: fixes from the review of pull request 108

| # | Claim | Verdict |
| --- | --- | --- |
| R9 | The Realm row's spoken name carries the host it shows, also when every Realm is on one host | proven: `crestSwitcher.test.ts` fails without the fix |
| R10 | Permissions' way back names the place it was opened from | proven for the screen (`permissionsBack.test.ts`); the Companions page passing its name is unproven: no check drives it |
| R11 | A quest's row in the Quests list has one ending for both its menus | proven: the ellipsis menu goes away while the secondary-click menu ends the quest (`channelQuests.test.ts` fails without the fix) |
| R12 | What a row of a status list is asking survives its move to another status | proven: `panelList.test.ts` fails without the fix |
| R13 | Archiving the quest on show leaves it, though its row is gone before the host answers | proven: `channelQuests.test.ts` fails without the fix |
| R14 | An archive answered after the window moved on leaves the window where it is | proven for the location rule: `location.test.ts` fails without the fix |
| R15 | The chosen errand's title is drawn in the text color | proven: `treeRow.test.ts` fails without the fix; the Outpost tree's note color is unproven |
| R16 | What is typed for the Journal survives opening an errand of the quest | proven: `stage.test.ts` fails without the fix |
| R17 | A change of width moves nothing from under Permissions | proven for the rule: the test fails when the rule ignores Permissions (mutation in a scratch worktree) |
| R18 | `mutations.py` restores the source when a test times out | unproven: read only |

Every test named fails with `apps/app/src` as it was before these fixes. On the end state: full test suite (731 files, 5726 tests), typecheck and Biome pass, and `live-checks.py` passes 13 of 13 in the desktop app. Not reproduced by a second agent.

## Addendum: the chosen row's contrast (last point of the review of pull request 108)

| # | Claim | Verdict |
| --- | --- | --- |
| R19 | With and without Increased Contrast, the text color reads on a chosen row's fill over the sidebar, the window's ground, the page and the Islands canvas, in every ready-made theme and Look | proven for the palette: `rowTints.test.ts` fails on a4c5e548 (Catppuccin light at 7:1, 6.82 on `#dce0e8`) and passes with `keepReadable` holding the text against the fill |

- Before and after: the new test copied over a worktree of a4c5e548, `vitest run apps/app/test/foundation/rowTints.test.ts`, fails; in the checkout it passes. Run a second time by the same agent, not by a second one.
- Without Increased Contrast no theme's colors change: comparing `keepReadable(...).colors.text` with each palette's `text` prints nothing at 4.5:1. At 7:1 it prints Catppuccin light, One dark, Rosé Pine light and Tokyo Night dark.
- Regressions: full test suite (731 files, 5727 tests), typecheck of the app, the desktop and the service, and Biome pass.
- Not proven: the look in the running app with Increased Contrast was not captured. Muted secondary text (ages, context lines) on a hovered or chosen row is outside this claim.
