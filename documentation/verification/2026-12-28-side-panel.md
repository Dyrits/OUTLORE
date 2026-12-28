# Proof: the channel and one side panel

- **Verdict:** not proven: 13 claims proven, 1 awaiting human judgment (C14, the look)
- **Work:** working tree on 4d067c26, delivered as `iterate/drop-columns` (the removal) and `iterate/side-panel` (the end state)
- **Agreement:** the owner's requests of 2026-12-28 (a simpler layout, then "more like Claude Code", its tab buttons included), the [specification](../capabilities/realm-workspaces/specifications.md#the-side-panel) and the [changelog](../changelog/0.4.4-Experimental.md) (CHG-1088)
- **Environment:** Linux, the Electron desktop app loading the Expo web server (`CI=1 bunx expo start --web --port 8123`) on the fake harness with the uncommitted demo patch of `documentation/readme/recording/demo-harness.patch`, driven with Playwright over CDP
- **Date:** 2026-12-28

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | A wide window shows the Outpost's channel and one panel, with no columns, notches or Fold | specification, request | proven |
| C2 | A quest opens in the panel and the channel keeps what was typed in it | specification | proven |
| C3 | The back arrow returns from a quest to the list | specification | proven |
| C4 | An errand opens in the panel, with a way back to its quest | specification | proven |
| C5 | Details holds the open quest's errands and details, or the channel's Rituals, History and Outpost; pressing the Outpost brings the quest list back | specification | proven |
| C6 | The panel hides and shows, and stays hidden after a reload | specification | proven |
| C7 | Expand gives the panel the channel's room, and Escape ends Expand and does nothing else | specification, CHG-0957 | proven |
| C8 | The sidebar is pinned on a device that never chose, and docks from 1100 px | specification | proven |
| C9 | What was typed in a quest is there after Details and after an errand | review finding P4 | proven |
| C10 | A comment on an errand waits in the quest's box, the errand stays open and says so | specification | proven |
| C11 | An archived errand is listed apart, restorable, with no ending buttons | review findings P5, R1 | proven |
| C12 | Below 820 px and on a phone there is no panel | specification | proven |
| C13 | Neither the channel nor the panel is narrower than 380 px | specification | proven |
| C14 | The panel's tabs look like Claude Code's: an icon and a name, the chosen one a bordered pill | request | awaiting human judgment |

## Evidence

### The running app (C1 to C13)

- **Check:** [live-checks.py](2026-12-28-side-panel/live-checks.py), 35 checks named by claim.
- **Result:** `35 of 35 passed`. The one console error, `BackHandler is not supported on web`, appears at phone width and comes from `shell/usePhoneBack.ts`, which this work does not change.
- Screenshots: [channel and quest list](2026-12-28-side-panel/1-channel-and-quest-list.jpg), [a quest in the panel](2026-12-28-side-panel/2-quest-in-the-panel.jpg), [a waiting comment](2026-12-28-side-panel/3-errand-with-a-waiting-comment.jpg), [an archived errand](2026-12-28-side-panel/4-archived-errand-in-details.jpg).

### Shown able to fail

- **Unit tests,** [mutations.py](2026-12-28-side-panel/mutations.py): ten behaviors broken one at a time in a copy, each caught by its test file: the panel's own way back counted as a channel press (C7), covered views unmounted (C9), a channel press keeping Details (C5), Escape taken whatever has it (C7), focus not kept in the panel, archived errands counted as needing the owner, a panel narrower than 380 px (C13), errands of the whole quest listed (C11), the sidebar pinned whatever was chosen (C8), and a quest opening with the panel still hidden (C6). Unbroken, the `shell/stage` tests with the roster and sidebar preference tests pass, 73 tests.
- **Running app,** `mutations.py <copy> --ui`: with the waiting-comment line, the archived row's Restore, the remembered hiding and the 1100 px dock broken, `27 of 32 passed` before the script stops for lack of a Restore button; the five failures are C10, C6, C8 and both C11 checks. Reverted, 35 of 35 pass again.
- **C1 to C4, C12:** they look for `#stage-channel` and `#stage-panel`, which the starting commit does not have.

## Regressions

| Check | Command | Starting commit | End state |
| --- | --- | --- | --- |
| Tests | `bun run test` | not run | pass: 716 files, 5662 tests, 64 skipped |
| Typecheck | `bun run typecheck` | not run | pass |
| Lint | `bun run check` | not run | pass: 6 warnings and 1 info, all in files this work does not change |
| Build | `bun run build` in `apps/desktop`, `bunx expo export --platform web` in `apps/app` | not run | pass |

## The first of the two pull requests

`iterate/drop-columns` is an in-between state, not to be released on its own. Its tree was checked separately: `bunx tsc --noEmit` in `apps/app` passes and the tests under `apps/app/test` pass (324 files). Nothing of it was looked at in the running app.

## Not proven

- **C14:** appearance needs the owner's eye. The screenshots show it.
- Not run: a real harness, a packaged app, a screen reader, Android.

## Reproduced

By a fresh agent given this file: `live-checks.py` gave 35 of 35; the ten unit mutations were all caught; typecheck and lint matched; `apps/app/test` passed (326 files, 2391 tests, 4 skipped). It did not run the `--ui` mutations, the full suite or the builds.

## Reproduce

```sh
bun install
bun run typecheck && bun run check && bun run test
# The running app: see documentation/readme/recording, then
python3 documentation/verification/2026-12-28-side-panel/live-checks.py
# Mutations, in a copy of the tree with its own bun install
python3 documentation/verification/2026-12-28-side-panel/mutations.py <copy>
```

## New files

The two scripts and four screenshots in [2026-12-28-side-panel](2026-12-28-side-panel/), and the unit tests under `apps/app/test/shell/stage/`.

## Addendum: the CodeRabbit review of PR 105

- **Work:** the fixes on top of 90ba1060
- **Verdict:** not proven: 5 claims proven, 2 unproven (R6, R7), rerun by the author only

| # | Claim | Evidence | Verdict |
| --- | --- | --- | --- |
| R1 | A hidden panel stays hidden when the window is made narrow and wide again | review-checks.py, stage.test.ts | proven |
| R2 | The focus stays in the panel on the Journal, Lore and budget pages of Details and on the way back | review-checks.py | proven |
| R3 | The 20 px Islands gap at 1100 px leaves both panes 380 px | review-checks.py, stageRules.test.ts | proven |
| R4 | A quest whose conversation cannot be read keeps the back arrow and offers Retry | stage.test.ts | proven |
| R5 | Choosing a sidebar mode keeps the pin the window shows | sidebarPreference.test.ts | proven |
| R6 | The errands of Details are walked from one parent map | read in the code; errandRoster.test.ts holds the listing, not the speed | unproven |
| R7 | mutations.py and live-checks.py exit nonzero when a check fails, and mutations.py restores the file it broke | read in the code | unproven |

- **Before and after,** [review-checks.py](2026-12-28-side-panel/review-checks.py), run after live-checks.py: with `apps/app/src` of 90ba1060, 0 of 4 (the panel came back at 534 px, the focus fell to `BODY` twice, the channel was 369 px); with the fixes, 4 of 4 on a new demo realm. The Lore and budget pages were added afterwards, 8 of 8 with the fixes; they were not run without them. Start Expo with `--clear` after changing a source file: with `CI=1` a restart alone served the earlier bundle.
- **Before and after,** unit tests: the two sidebarPreference tests and the two new stage tests (R1, R4) fail with `apps/app/src` of 90ba1060 and pass with the fixes.
- **Regressions:** live-checks.py 35 of 35; mutations.py 10 of 10 caught; the full suite 717 files and 5669 tests passed, 64 skipped; typecheck passes; lint as before; the desktop build and the web export pass.
- **Not changed:** a quest thread is still marked read while its Companions tab covers it, as the columns did before this work (`shownThreadIdsOf` on 4d067c26 did not look at the tab). The saved Outpost views are not readable by the earlier build, which the no-compatibility promise allows.

