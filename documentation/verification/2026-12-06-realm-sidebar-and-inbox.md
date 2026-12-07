# Realm sidebar, Borderlands channels, and Inbox, batch 2 of the Realm interface revision (task 27) · 2026-12-06

Branch `iterate/realm-sidebar` (branched from `iterate/realm-columns` at `76a3b3cf`), macOS 26.6.2, Bun 1.4.4.
Scope: tasks 17 to 26 (`8e20e7d7` CHG-0977 approval, `36193df7` task 17, `0e3be5be` task 18, `099b0501` tasks 19–20, `b25c016c` tasks 21–22, `a5b6f930` tasks 23–25, `3fcc0ef0` task 26) plus the wrap-up Standards and Specifications review fixes (`SPEC-01`–`SPEC-07`, `STD-01`–`STD-10`).
The owner's acceptance is not given here. Nothing below was run in a window: no agent ran the live app, and `bun run package` was not run.

## What was run

Run after the wrap-up review fixes:

| # | Command | Result | Can the check fail |
| --- | --- | --- | --- |
| 1 | `bun run typecheck` | exit 0 in 7 of 7 workspaces (`@outlore/contracts`, `@outlore/channel`, `@outlore/relay`, `@outlore/controller`, `@outlore/service`, `desktop`, `app`) | Any workspace exits non-zero |
| 2 | `bunx biome check .` | exit 0: 6 warnings and 1 info, all pre-existing (`noImportantStyles` in `documentation/architecture-audit/*.html`, `useIndexOf` in `apps/app/src/ui/radioKeys.ts`) | Any error |
| 3 | `bun run test` | exit 0: 586 test files passed, 4 skipped (590); 4,990 tests passed, 31 skipped (5,021) in 138.23s | Any test fails |

The 4 skipped files / 31 skipped tests are live-harness and environment-gated tests (`claudeLive.test.ts`, `liveHarnesses.test.ts`, and platform/external-tool tests); none is in this batch's area.
Each commit also passed the `.githooks/pre-commit` hook (Biome on staged files, 7-workspace typecheck, and affected Vitest tests).

## Acceptance 6, 8 and 10, and the blueprint's Proofs

CHECKED means a pure rule, service/store test, or static render in a test proves it, and the test fails when the rule is broken. UNPROVEN means it needs the live app or a second device.

| # | Claim | Code and tests | Verdict |
| --- | --- | --- | --- |
| 6 | In the Outposts view each Outpost's arrow, folded at first, unfolds its quests and errands; the Status view groups the Realm's quests and errands by status, hides exactly the statuses the owner hid, and draws no status dot | `apps/app/src/shell/realmSidebar/{outpostTreeRules.ts,outpostTree.tsx,statusViewRules.ts,statusView.tsx,realmSidebar.tsx}`; `apps/app/test/shell/{outpostTreeRules.test.ts,statusViewRules.test.ts,realmSidebar.test.ts}` | CHECKED in rules and static renders; live look and feel UNPROVEN |
| 8 | Channel context and tools of Realm A name nothing of Realm B; deleting a non-empty Realm (including a Borderlands channel with messages) warns with exact counts (`borderlandsMessageCount`) and archives it, while an empty Realm deletes at once | `packages/service/src/work/{channels.ts,questPlacement.ts,guildmasterContext.ts,startingContext.ts,matching.ts,guildmasterPreflight.ts,guildmasterOutposts.ts,outpostResolution.ts,outpostChecks.ts,outpostActions.ts,reach.ts,realmLifecycle.ts,realmDeletePreview.ts,suggestions.ts,suggestionOutcomes.ts}`; `packages/service/test/work/{channelRealmScope.test.ts,realmLifecycle.test.ts,realmEraseGuards.test.ts}`; `apps/app/test/settings/{realmDeletion.test.ts,realmSettingsRules.test.ts}` | CHECKED |
| 10 | A pinned Outpost is first on every device of the Realm (ordered from host-backed `pinnedAt` + `sortOrder`, shared by wide `OutpostTree` and narrow `sideMenu`/`phoneChoices`) | `apps/app/src/shell/realmSidebar/outpostOrder.ts`, `apps/app/src/shell/{sideMenu.tsx,phoneChoices.ts}`; `apps/app/test/shell/{outpostTreeRules.test.ts,phoneChoices.test.ts}` | CHECKED in rules; seeing a pin from a second real device UNPROVEN |
| P1 | Two-Realm store test: after `0086_realm_borderlands` and `repairBorderlandsOrigins`, run twice (idempotent), each Realm's Borderlands channel holds its own quests' origins and no quest, message or lore entry is lost | `packages/service/src/core/channelStoreMigrations.ts`, `packages/service/src/work/questOrigins.ts`, `packages/service/src/work/startupCleanup.ts`; `packages/service/test/core/realmBorderlandsMigration.test.ts` | CHECKED |
| P2 | Channel context and tools of Realm A name nothing of Realm B | `packages/service/test/work/channelRealmScope.test.ts` | CHECKED |
| P3 | `ReadInbox` on a two-Realm host with a quest in every state: exact rows and count (approvals, questions, off-topic suggestions, budget/chatter holds, failures, missing folder, unread messages; scoped to the Realm; global Chronicler attention flag derived separately in `useRealmSidebarData.ts`) | `packages/service/src/work/{attentionItems.ts,inboxHandlers.ts}`, `packages/contracts/src/{inbox.ts,inboxRequests.ts}`, `apps/app/src/shell/useRealmSidebarData.ts`; `packages/service/test/work/attentionItems.test.ts`, `apps/app/test/shell/{inboxRules.test.ts,realmSidebar.test.ts}` | CHECKED |
| P4 | `ReadStatusRows` returns every quest and errand of the Realm with status, Outpost name, and timestamp; `StatusView` defaults to every status except Archived, Fulfilled folded, empty groups omitted, no status dots | `packages/service/src/work/statusRows.ts`, `packages/contracts/src/statusRows.ts`, `apps/app/src/shell/realmSidebar/{statusViewRules.ts,statusView.tsx}`; `packages/service/test/work/statusRows.test.ts`, `apps/app/test/shell/statusViewRules.test.ts` | CHECKED |
| P5 | Dragging a quest onto another Outpost (or Borderlands) asks, moves, and is refused while running; Outpost reorder persists via `ReorderOutposts` | `apps/app/src/shell/{questDrag.web.tsx,questDrag.tsx}`, `apps/app/src/shell/realmSidebar/{outpostTreeRules.ts,outpostTree.tsx}`; `apps/app/test/shell/outpostTreeRules.test.ts` (`pendingQuestMoveOf`), `packages/service/test/work/questMoves.test.ts` (running-quest refusal) | CHECKED in rules and service; pointer drag in browser/Electron UNPROVEN |
| P6 | Wide sidebar layout, flat bottom bar (sidebar toggle, Workshop, Crests, Archive, New Realm `+`), Workshop menu Chronicler entry with attention dot, Archive `Archived` / `History` tabs, tucked sidebar top-bar toggle with Realm Crest and Inbox count, wide Quick open (`Open the Inbox`) and narrow Quick open (`Open the Chronicle`) | `apps/app/src/shell/realmSidebar/{realmSidebar.tsx,bottomBar.tsx,inboxRow.tsx,sidebarUsage.tsx,sidebarViewStore.ts,workshopMenu.tsx}`, `apps/app/src/shell/{wideShell.tsx,topBar.tsx,topBarSidebarButton.tsx,inboxPage.tsx,archivePage.tsx,quickOpen/quickOpenActions.ts,quickOpen/quickOpenModal.tsx}`; `apps/app/test/shell/{realmSidebar.test.ts,quickOpen.test.ts}` | CHECKED in static renders; live look and feel UNPROVEN |

## Live checks for the owner

Throwaway data, in the development app (`tmp=$(mktemp -d) && OUTLORE_DATA_DIR="$tmp" bun run dev`, outside a thread's sandbox, port 8081 free).

1. **Two Realms & Borderlands isolation**: Create a second Realm. Send messages in each Realm's Borderlands channel and start a quest in each. Verify each Realm's Borderlands shows only its own messages and quests, and the channel's Companion names nothing from the other Realm.
2. **Delete a Realm with Borderlands messages**: Attempt to delete a Realm whose only content is a Borderlands message; confirm the warning includes the Borderlands message count and archives the Realm instead of deleting it immediately. Delete an empty Realm and confirm it deletes at once.
3. **Sidebar layout top to bottom**: Confirm header (Realm Crest, name, host name, no Chronicle pill and no usage ring), Search button, Inbox row (with count badge when items exist), `Outposts` | `Status` switch, scrolling tree/list, Reserve/Plan usage block at the foot (no ring), and the flat bottom bar (`sidebar toggle`, `Workshop`, flat `Crests`, `Archive`, `+` New Realm — no nested pill, uniform button size and gaps).
4. **Outposts view**: Confirm Outposts start folded, clicking the chevron unfolds quests and errands with status dots, Borderlands sits at the bottom, and pinning an Outpost moves it to the top and keeps it first on a second device.
5. **Drag to move & reorder**: Drag a resting quest onto another Outpost or Borderlands and confirm the move dialog asks and moves it; confirm a running quest is refused. Reorder Outposts and confirm the order persists across reload.
6. **Status view**: Switch to `Status`; confirm quests and errands are grouped by status with no status dots, `Archived` is hidden by default, `Fulfilled` starts folded, empty groups are hidden, and toggling status filters hides/shows exactly the chosen statuses and survives reload.
7. **Inbox**: Click the Inbox row; confirm approvals, questions, off-topic suggestions, holds, failures, missing-folder notices, and unread items for the current Realm appear and pressing each row opens its exact quest, errand, or channel.
8. **Archive History & Workshop Chronicler**: Click the bottom bar's Archive button and switch between `Archived` and `History` (Chronicle timeline). Open the Workshop gear menu, confirm `Chronicler` appears with a dot when the global Chronicler needs attention, and opens the global Chronicler conversation.
9. **Tucked sidebar toggle & Quick open**: Narrow the wide window below 1400 px (between 820 and 1400 px) and confirm the top bar shows the tucked sidebar button with the Realm Crest and Inbox count. Press `Cmd+K` on wide and confirm `"Open the Inbox"` appears (no `"Open the Chronicle"`).
10. **Narrow window / phone**: Below 820 px (and on phone), confirm the side menu keeps Chronicle, uses the shared Outpost order (pinned first), and Quick open still offers `"Open the Chronicle"`.

## Not run

The live app on any screen or phone; a second device checking a pinned Outpost; `bun run package` and its launch check; Windows and Linux; a packaged build; a release run.
