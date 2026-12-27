# Proof: a new quest opens on what it can do, and the sidebar starts one (CHG-1072)

- **Verdict:** proven for the behaviour below; the look awaits the owner.
- **Work:** `d198d34`..working tree on `iterate/redesign-new-quest`
- **Agreement:** [conversation panes](../capabilities/conversation-panes/specifications.md) and [Realm workspaces](../capabilities/realm-workspaces/specifications.md), both CHG-1072; [the redesign plan](../art-direction/2026-12-25-interface-redesign.md), batch 6.
- **Environment:** Linux cloud container, Bun, Electron 45 under xvfb with `apps/desktop` built and the Expo web server, the demo seed and demo harness (never committed). A phone is a 400x860 mobile viewport of the same window, not a device.
- **Date:** 2026-12-25

## Claims

| # | Claim | Source | Verdict |
| --- | --- | --- | --- |
| C1 | The sidebar's New quest starts an empty quest and opens it on "What should this quest do?" | specification | proven |
| C2 | It starts in the open quest's Outpost, else the page's, else the Borderlands | specification | proven |
| C3 | The screen shows only on a quest's own thread with nothing said, no Ritual, a thread that takes turns | specification | proven |
| C4 | A tier card sets the quest's whole stack and is the one filled; arrow keys move among the cards | specification, review | proven |
| C5 | Only the tiers that are set are offered, under the owner's names | specification | proven (test) |
| C6 | "In <place>" moves the quest after the existing confirmation | specification | proven |
| C7 | Recent lists up to four other quests of the place, latest first, no empty quests or Rituals, and opens one | specification | proven |
| C8 | The first message replaces the screen with the conversation | specification | proven |
| C9 | Typing `!` opens the terminal in the conversation's place | review finding | proven |
| C10 | A default quest budget's line does not hide the screen | review finding | proven |
| C11 | On a narrow window the cards sit over the message box | specification | proven |
| C12 | How it looks | redesign goal | awaiting human judgment |

## Evidence

- **Live checks** ([script](2026-12-25-redesign-new-quest/live-checks.py), 11 checks over Electron's debugging port, exit 1 on a failure): C1, C2, C4, C6, C7, C8, C9, C10, C11. All pass on the end state. The two console errors, "BackHandler is not supported on web", appear on the starting commit too.
- **Shown able to fail:**
  - On `d198d34` the earlier 10-check version failed 9 (no screen, no cards).
  - With `isTerminalOpen: false` written into `newQuestSlots.tsx`, the `!` check fails.
  - With the conversation never drawn after the screen leaves, three checks fail: the recent quest, the terminal and the first message.
- **Rules** (`newQuestRules.test.ts`, `sidebarStartRules.test.ts`): C2, C3, C4, C5, C7, C10. **Wiring** (`newQuestSlots.test.ts`, `realmSidebar.test.ts`): which thread the pane hands the screen, a card's backups, where the cards sit, the button. [24 mutations](2026-12-25-redesign-new-quest/mutations.py), each broken alone in a scratch worktree, all caught.
- **Pictures:** [desktop, phone, phone dark](2026-12-25-redesign-new-quest/screens.jpg).
- **Reproduced:** a second agent reran the app tests (2423 then), typecheck, lint, build, the 13 mutations and the 10 live checks of that time, with the same results, and found the live checks too weak: they passed with the conversation never drawn, a card's backups, the page on show and the pane's Ritual, errand and turn guards unobserved. The application code has not changed since; the stricter checks, the new test file and the added mutations were run by the author only.

## Regressions

| Check | Command | End state |
| --- | --- | --- |
| Tests | `ELECTRON_RUN_AS_NODE=1 node_modules/.bin/electron node_modules/vitest/vitest.mjs run` | 709 files and 5694 tests pass; 5 files and 64 tests skipped |
| App tests after `newQuestSlots.test.ts` | `node node_modules/vitest/vitest.mjs run apps/app/test` | 320 files and 2429 tests pass; 4 skipped |
| Types | `bun run typecheck` | pass |
| Lint | `bun run check` | 6 warnings, 1 info, as before the work |
| Build | `cd apps/desktop && bun run build` | pass |

## Review

A fresh reviewer's findings were fixed: a default budget's line hid the screen; `!` opened a terminal that never showed, which blocked sending; a refused New quest stayed in the sidebar over later refusals; the tier cards had no radio keys and their name left out the effort; `threadPane.tsx` passed the soft size limit. Left as they are: an archived open quest does not decide where New quest starts (the specification now says so); `newQuestRules.ts` reads the tier hints from `settings` and the recency order from `shell`.

## Not proven

- C12: the pictures are for the owner.
- "The open quest's Outpost" falls back for a quest the sidebar does not list, such as an archived one, as the specification says.
- Not run: an Android or iOS device, the packaged app, a real harness, a screen reader, a paired host, choosing a tier whose harness is not installed.

## Reproduce

```sh
git checkout <this commit> && bun install
node node_modules/vitest/vitest.mjs run apps/app/test
# mutations, in a scratch worktree with its own bun install
python3 documentation/verification/2026-12-25-redesign-new-quest/mutations.py <worktree>
# live checks: build apps/desktop, start the Expo web server on 8123, and start Electron with OUTLORE_HARNESS=fake (the
# echo harness) and --remote-debugging-port=9377, holding an Outpost "storefront" with a quest "Release 2.4" whose
# first message is "Prepare the 2.4 release". The recording's demo harness patch is not needed, and no longer applies.
# This setup was not rerun: the checks were run with the patch's hunks re-applied by hand.
python3 documentation/verification/2026-12-25-redesign-new-quest/live-checks.py
```

## After the pull request's review

Two tiers holding the same stack now choose one card, cards are keyed by tier, a New quest refusal that arrives after
the owner pinned or reordered an Outpost says nothing, and `mutations.py` exits 1 on a missed or skipped mutation. Checked
by `newQuestRules.test.ts` and `useStartQuest.test.ts`, whose two new cases fail without the fixes, the mutations,
and the app tests (321 files, 2435 tests); the live checks were not
rerun.

