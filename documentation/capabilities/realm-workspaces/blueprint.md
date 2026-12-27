# Realm workspaces blueprint

Status: design of the 0.4.0-Experimental revision, drafted 2026-12-04, revised the same day for pane folding (CHG-0955) and settled (CHG-0957); **all five batches are built** (batch 1 CHG-0974, batch 2 CHG-0978, batch 3 CHG-0980, batches 4 and 5 CHG-0988 to CHG-0992) and checked by tests, **not seen on a live app**; the verdict of each acceptance line is in the [proof](../../verification/2026-12-15-realm-workspaces-revision.md) (CHG-1019); for the [specifications](specifications.md) (CHG-0931 to CHG-0957, CHG-0974 to CHG-0992, in the [0.4.0-Experimental changelog](../../changelog/0.4.0-Experimental.md)).
It starts from the 0.3.0 code (commit `76bb8d21`), with 0.2.15-Pre-Alpha as the behavior reference for the panes.
The Realm record, the Outpost rename, Realm lore, connector and Companion scopes, the reactive theme provider, Quick open and Realm management stay as 0.3.0-Experimental built them; the earlier text of this file describes that build and is in git.
It lives in the host service and the app, inside the parts of the [architecture](../../architecture.md), under [0030](../../architecture-decision-record/0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md), [0031](../../architecture-decision-record/0031-the-theme-is-reactive-so-a-realm-switch-recolors-the-app-at-once.md) and the proposed [0032](../../architecture-decision-record/0032-each-realms-borderlands-has-its-own-channel.md), [0033](../../architecture-decision-record/0033-a-channel-shows-requests-as-records-and-takes-quests-words-as-the-quests.md), [0034](../../architecture-decision-record/0034-desktop-and-web-watch-every-paired-host-over-a-light-link.md) and [0035](../../architecture-decision-record/0035-crest-artwork-ships-with-the-app-and-a-realm-stores-its-number.md).
Facts about the code come from reading it on 2026-12-04; nothing was run.

"Wide" below means a desktop or web window of 820 px or more.
Under 820 px, and on the phone, today's narrow view stays unless a rule says otherwise.

## Batches

| Batch | Content | Migration | Size |
| --- | --- | --- | --- |
| 1 | Three columns with folding; splits and quest Pins removed | none | large |
| 2 | Sidebar: Outposts, Status, Inbox, bottom bar; each Realm's Borderlands channel | `0086_realm_borderlands` | large |
| 3a | Requests and quests' answers in the channel | `0087_quest_answers` | large |
| 3b | Forwarding | `0088_forwards` | small |
| 3c | Read-only errands and their questions | none | medium |
| 3d | Running background work (starts with a probe) | none | medium |
| 4 | Theme gallery and Crests | `0089_realm_gallery` | medium |
| 5 | Dots for other hosts | none | medium |

Each batch leaves the typecheck and the tests green and a usable app under `bun run dev`.
The batches are broken into tasks `01` to `63` in [tasks](tasks/); batch 1 holds `01` to `16` and `60` to `63`. The owner approved `01`, `02`, `03`, `14` and `15` (CHG-0954) and the rest of batch 1, `04` to `13`, `16` and `60` to `63` (CHG-0957), to be built one after another; batches 2 to 5 were approved later (CHG-0977, CHG-0979, CHG-0981, CHG-0986) and all are built; task 59 closed the revision (CHG-1019); while batch 1 was being built, the columns were reached behind a development switch until they replaced the splits.
Until its batch, an older part keeps working: the 0.3.0 sidebar through batch 1, writable errands until 3c, drawn Crests and Custom themes until 4.

Each Realm's Borderlands channel is in batch 2, not 3: today one conversation is shared by every Realm (`ensureGuildmaster` keys it `borderlands`), so batch 2's Inbox and Borderlands row would be wrong without it.
Batch 4 depends on no other batch and may move earlier, but only by renumbering the migrations here before any of them has run.

### Migration rules

- The numbers in the table are reserved. The migrator skips every number at or below the highest one already applied, so migrations merge and first run in ascending order.
- A migration that has run on a persistent store, the owner's `Outlore Dev` database included, is never edited, renamed or renumbered; a correction is a new migration with the next number, and the later reservations move up here first.
- A branch that is not yet merged runs against a throwaway `OUTLORE_DATA_DIR`, never against `Outlore Dev`. On 2026-12-04 a migration renumbered after unmerged work had run against it stopped that database from upgrading.
- Work outside this blueprint takes no number from the table without moving it here. No local branch held a migration above `0085` on 2026-12-04.

## Batch 1: three columns

Pane notches and Fold of 0.2.15-Pre-Alpha stay (owner, 2026-12-04, CHG-0953). The rules are the specification's [Folding and notches](specifications.md#folding-and-notches); the 0.2.15 code they come from is `paneChain.ts`, `paneSession.ts`, `paneNotches.ts` and `paneStrip.tsx` at the tag.
0.3.0 kept Fold and notches inside its split tree (`shell/arrangement/`, `paneTreeHost.tsx`) and saved folds per quest; the columns replace that tree, and folds are saved per Outpost.

### Modules

- **Column plan** (`apps/app/src/shell/columns/columnPlan.ts`, new, pure): the one place that holds the [width table](specifications.md#widths). Interface: `columnPlanOf({windowWidth, sidebarWidth, isSidebarShownDocked, islandGap, isQuestPanelShown, isErrandPanelOpen, foldedColumns, lastPanel, expanded}) → {sidebar: "docked" | "tucked", sidebarWidth, gap, columns: {kind: "channel" | "quest" | "errand", width}[], away: kind[]}`, with `narrowBelow = 820`, `tripleFrom = 1170`, `dockFrom = 1400` and `minColumnWidth = 380`. `away` names the columns that are on but not shown (folded, given way or hidden by an expanded one), which become notches. Invariants: at least one column; no column under 380 px; the channel gives way to nothing but a fold or an expand; below 1170 px, of the quest and errand columns the one not brought back last gives way when all three are unfolded. A folded column takes no room. Expanding shows one column and leaves the sidebar as it is. The Islands gap yields before a column does: the gap used is the chosen one capped by what three columns leave (at 1200 px, 15 px). So that a sidebar can stand docked beside three columns from 1400 px, its least width drops from 284 to 240 px, and there it takes 240 px and the gap 4 px, both growing back as the window widens. While the switch is on the wide shell follows the plan's sidebar answer — tucked below 1400 px, and the docked width and gap the plan returns — which task 07 builds, together with the 240 px least width; until then, a docked sidebar below 1400 px is the one case the columns do not fit behind the switch.
- **Column state** (`columns/columnState.ts`, new, pure): what each gesture does to `{isQuestPanelShown, isErrandPanelOpen, foldedColumns: ("channel" | "quest")[], lastPanel, expanded}`: fold, bring back, close, expand, end expand and toggle. It replaces `paneSession.ts` of 0.2.15. The errand column is the last one, so folding it is closing it and it is never listed as folded. Invariant: at least one column that is on stays unfolded.
- **Column notches** (`columns/columnNotches.ts`, new, pure): which notches stand on which edge of each shown column, from the plan's `columns` and `away`, as `paneNotchesOf` of 0.2.15 did, without the New errand notch. It draws with the existing `paneStrip.tsx` (the notch across the gap between two shown columns, `straddleReachOf`, comes back from the tag), `paneNotches.ts` and `notchMarks.tsx`; `childStatusOf` moves from `arrangement/` to `columns/childStatus.ts`.
- **Outpost views** (`apps/app/src/shell/outpostViews.ts`, built, task 02): what each Outpost, and each Realm's Borderlands, had open on this device. Interface: `load(place)`, `save(place, view)`, `recentQuestIds(host)` — the recently opened quests are one list per host, as task 02 built it — where `place = {hostKey, realmId, outpostId | null}` and `view = {questId, isQuestPanelShown, foldedColumns, lastPanel, errandByQuest, channelTab, questTab}`. Whether the errand panel is open is one value for the device. Expanding is not remembered. A quest or errand that no longer exists is dropped by the caller that loads the view (task 07), not by the store. It replaces the Arrangement store, for Quick open's recent quests and for the phone's last shown errand too.
- **Column host** (`apps/app/src/shell/columns/columnHost.tsx`, replacing `paneHost.tsx` and `paneTreeHost.tsx`): draws the planned columns as Islands cards or Flat panes, with their notches and with resizers between them. A column that was shown and is away stays mounted out of sight, keeping its tab, scroll and draft; only shown conversations are marked read. An expanded column has **Shrink** in place of Expand and Fold (`ShrinkPaneButton` beside the two in `ui/questHeaderButtons.tsx`, task 08), which ends the Expand (CHG-0957). Shares are one device-wide list by column, with **Equal widths**, as `sharesOf` and `resizedWeights` of 0.2.15's `paneChain.ts` did.
- **Panel list** (`apps/app/src/shell/panelList/`, new): the list of both panels and, in batch 2, of the Status view. Interface: pure `statusGroupsOf(rows, {shownStatuses, foldedStatuses, search}) → groups` in the urgency order of [mission-tracking](../mission-tracking/specifications.md#mission-state), empty groups left out; a row is title, latest news (the first line of `lastExchange.reply`, 90 characters) and age, with no status dot. Defaults: every status but Archived, Fulfilled folded. Shown and folded statuses are kept per device for each of the three lists.
- **Quest column** (`columns/questColumn.tsx`): the Outpost's quests as a panel list headed by **New quest**, or one quest with a back arrow, title, mark Fulfilled and menu, keeping its Missives, Quest (or Ritual) and Companions tabs. Both have Expand and Fold, when the host offers them, and Close. Rituals stay on the channel's Rituals tab, headed by **New Ritual**, and open here. (`quests/questPanel.tsx` and `conversation/questPanelOf.tsx` are the older details column and keep their names; new modules say column.)
- **Errand column** (`columns/errandColumn.tsx`): the open quest's errands and Ritual runs as a panel list, or one of them with the same header. One button at the right end of the top bar opens and closes it, and shows the quest panel with it when that is closed; it carries a dot when an errand needs the owner, and the channel's quest-panel button carries one while the quest panel is not shown.
- **Navigation** (`shell/location.ts`): the channel is always the open quest's Outpost, so opening a quest from anywhere (Quick open, sidebar, Inbox, a link) switches the channel first. `pendingPaneSplit`, `reopenPaneCount` and their events go. A wide window opens on the last Outpost's channel, a first start on the Borderlands; the home screen stays in the narrow view.

### States

| State | The panel shows |
| --- | --- |
| Outpost with no quest, search with no match, every status hidden | One line saying which, with the way out (New quest, clear, show statuses). |
| Open quest archived while open | "Archived", with Restore, and the back arrow. |
| Open errand archived while open | Its list. |
| Open quest or errand deleted or erased | Its list. |
| Errand panel open with no quest chosen | "Open a quest to see its errands." |
| Quest column folded, errand column shown | The quest's notch on the errand column's left edge. |
| Closing or folding would leave no column | The rightmost folded column that is still on comes back. |
| Another quest chosen | That quest's last errand on this device, or its errand list. |

### Removed

`shell/arrangement/`, `paneTreeHost`, the divider and drop modules (`paneDrag*`, `paneMoves`, `paneMarks`, `paneDividerBar`), the old pane header menu (`paneChrome`) and `paneHostRules`, `usePaneOpening`, `usePaneCommands`, `usePaneRequests`, `usePaneAsks`, `closedPanes`, the desktop errand starter, the wide window's Quests and Errands tabs, Reply on a message of a quest (wide; Comment stays), the split and reopen shortcuts of Quick open, the Pins section and pane maps, the phone's panes sheet and quest Pins, and the `PinQuest` request with `MissionSummary.pinnedAt`.
`missions.pinned_at` stays in the table, unread.
`paneStrip.tsx`, `paneNotches.ts`, `notchMarks.tsx` and the Expand and Fold buttons of `ui/questHeaderButtons.tsx` stay for the columns.
The device deletes the Arrangement records at first start, carrying the recently opened quests into Outpost views.
A channel's Reply shows on hover, on keyboard focus, and always on touch.

### Keyboard

Tab order is sidebar, channel, quest column, errand column, and in a column its left notches, its content, its right notches; an opened panel takes focus; after a fold or a close, focus moves to what brings the column back (its notch, else the list notch, else the panel's button), and after Shrink or Escape ends an Expand, to the Expand button of the column that was expanded; going back to a list focuses the row left; Escape ends Expand and does nothing else in the columns — new, since 0.2.15-Pre-Alpha has no Escape handling for panes, and agreed in CHG-0957: going back from an open quest or errand to its list is its back arrow's, not Escape's — and its listener sits on the document in the bubble phase, ignoring an Escape that an input, a menu, the terminal or an earlier handler already took (today's `useEscapeKey`, which listens in the capture phase and stops propagation, is not reused); each icon button and notch names its target; groups keep `aria-expanded`. Fold has no shortcut of its own, as in 0.2.15-Pre-Alpha.

### Proofs

- `columnPlanOf` over every width from 820 to 2200 px, each Islands gap and Flat and each fold: the table's columns, none under 380 px (acceptance 14).
- Column state and notches, pure: each gesture, never zero columns, which notch stands where and what it does; no New errand notch.
- A mounted window: fold, press the notch, expand and Escape keep the drafts; a fold survives a restart (acceptance 4 and 5).
- A mounted window: switching quests keeps the channel's instance and a typed draft; switching errands keeps the quest's (acceptance 5).
- Outpost views: save, reload from a fresh store, same open quest and errand; a vanished one is dropped (acceptance 4).
- A search finds no `arrangement`, `splitDown`, `PinQuest` or `pendingPaneSplit`; the phone's tests pass with the sheet and Pins gone.
- `apps/desktop/scripts/check-package.ts` looks for text the new window shows ("Borderlands" and "Outposts" in place of "Start a new quest"); a package check runs.
- Owner: the three columns at 1200 px (the window as it opens), at 1440 px, on a wide screen and narrowed under 1170 px; folding, the notches and Expand.

## Batch 2: sidebar

### Modules

- **Sidebar** (`shell/realmSidebar/realmSidebar.tsx`, rewritten): Realm name and host, search field, Inbox row, the Outposts or Status switch, the scrolling view, usage, and the bar. The Needs you and Running cards, the Outposts line, its flyout and the usage ring leave the wide sidebar; `activitySection`, `ReadRealmActivity` and the phone's Outpost rows stay for the phone. Usage is `sidebarUsage.tsx` without the ring: budget meters and provider marks with status dots. A tucked sidebar's toggle carries the Inbox count and the current Realm's Crest, since the window opens at a width that tucks it.
- **Outposts view** (`shell/realmSidebar/outpostTree*`): 0.2.15's `railQuests`, `railRows`, `railOutline` and `questDrag*`, brought back from the tag under the Outpost names. Each Outpost has a status dot (the roll-up of its quests), an arrow folded at first and kept per device, which reads the quest's threads only when unfolded. Order: one pure `outpostOrderOf` (pinned first, then the host's `position`; a new Outpost last), used by the phone too; dragging reorders within the pinned or unpinned group through `ReorderOutposts`. Dropping a quest on another Outpost opens today's move confirmation and `moveQuest`, which refuses while a thread runs. Pin, Move up, Move down and Move to in each row's menu are the keyboard and touch way. The Borderlands stands below a divider with no pin, drag, rename or removal.
- **Status view**: the panel list over a new `ReadStatusRows {realmId, statuses}`, which returns the Realm's quests and errands with the status shown for each, its Outpost and latest news; Archived rows are read only when asked. An errand stands under its own status, naming its quest.
- **Attention** (`packages/service/src/work/attentionItems.ts`, new): the one definition of what needs the owner in a Realm: open questions and off-topic suggestions, budget holds, chatter pauses, failures, missing folders, and unread messages, each of a quest, errand or channel that is open, Rituals and their runs included. Interface: `ReadInbox {realmId} → {rows}` where a row is a kind, Outpost, quest, thread, question or message, title and time; and `needsOwnerOf(realmId)` for batch 5. Invariant: a request stays until resolved; an unread row leaves when its conversation is read.
- **Inbox** (`shell/inboxPage.tsx`, new): replaces the Chronicle's place on wide windows; the sidebar row shows the row count; opening a row switches the channel, opens the quest or errand and scrolls to the request. The Archive page gains a **History** tab over the routine entries of `ReadChronicle`. The global Chronicler's menu entry is gone, and its conversation is closed (CHG-1061). The phone keeps the Chronicle. Quick open's "Open the Chronicle" becomes "Open the Inbox" on wide windows.
- **Bar** (`shell/realmSidebar/bottomBar.tsx`): sidebar toggle, Workshop, the Crests (`CrestSwitcher`, Icons or Dots, each labeled with its Realm; shrinking, then scrolling), Archive, New Realm.
- **Realm channels** (`work/channels.ts`, split out of `guildmasterPlace.ts`): a channel's key is an Outpost id or `borderlands:<realmId>`. `ReadGuildmaster` takes a `realmId` with a null `channelId`; `prepareRitual`'s Borderlands check (`guildmasterPreflight.ts`, through one `isBorderlandsChannel` helper), `placeQuestOrigin`, `echoUserMessageToParent`, `replyToMessage`, `moveHostChroniclers`, `eraseRealm` and `PreviewRealmDelete` (which gains the count of the channel's messages) follow ([0032](../../architecture-decision-record/0032-each-realms-borderlands-has-its-own-channel.md)). `readGuildmasterContext`, `find_missions`, `act_on_mission` and `send_thread_message` are cut to the caller's Realm for a channel; the global Chronicler, which kept the host, is closed (CHG-1061).

### Data

`0086_realm_borderlands` rewrites `missions.chronicler_channel` from `borderlands` to `borderlands:<realm_id>`.
A repair at start, safe to repeat, then moves the origin message of any Borderlands quest of another Realm into that Realm's channel with `placeQuestOrigin`.
Outpost folds, Status choices and the view switch are device storage.

### Proofs

- A store test on a two-Realm database: after `0086` and the repair, run twice, each Realm's channel holds its own quests' origins and no quest, message or lore entry is lost.
- Channel context and tools of Realm A name nothing of Realm B (acceptance 8).
- `ReadInbox` on a two-Realm host with a quest in every state: exact rows and count; each resolves as its rule says.
- Outposts view: folded at first, unfolds quests and errands; Status view hides exactly the hidden statuses and draws no dot (acceptance 6). A pinned Outpost is first from a second device (acceptance 10).
- A drag onto another Outpost asks, moves, and is refused while running.
- Owner: the sidebar and both views.

## Batch 3: the channel as main conversation

### 3a: requests and answers

- **Channel requests** (`work/channelRequests.ts`, new): `ReadChannelRequests {realmId, outpostId | null}` returns, for the quests (Rituals and their runs included), errands and mentioned Companions of that channel, each question (open, answered by a person, or Withdrawn; not those allowed without asking), off-topic suggestion, budget or chatter hold (one card for each budget stop, however many threads it holds) and failure with no backup left, each with the quest and errand names. `Question` gains `reach`, the sentence saying how far Always allow goes (this Outpost, or this quest in the Borderlands), derived where `insertPermission` decides it. Nothing is stored for the channel.
- **Request cards** (app): the quest conversation's own cards, drawn from these records and answered by the same requests, so one answer settles both. The quest's `summary` is shown as its quoted words and the service's `details` apart as the exact command. Message text is never read as a card. Cards stand at the time asked; while an open one is out of view a "waiting" button at the foot of the channel scrolls to it. A new request is announced to screen readers. While the link is down the buttons are off. At a restart the service already sets open questions to Withdrawn.
- **Quest answers** (`work/questAnswers.ts`, new): owns what a channel is owed. Every owner message to a quest's top thread (first, follow-up, Comment, forward) records a request. When a turn of that top thread completes, or a turn of an errand of the quest, reported or not (CHG-0993, CHG-1059), when the owner stops, marks done, archives or deletes an errand of an open quest (CHG-1059), and when the background work of the quest or of an errand ends by itself (CHG-1001), and in every case only when the quest's own latest turn completed, and not after an interrupt, a failure or a restart, `answerRequests(missionId)` posts one message if the quest is **settled**: no turn running, no delivery waiting and no thread Underway, Waiting or in Attention in its tree (asides apart), no background work, and an agent reply written since the latest request. One answer covers every open request. A reply made while anything is unsettled stays in the quest.
- The posted message is the reply's text in full, appended at the bottom of the channel as a message of the quest's top thread, kept to the conversation, then wakes the channel (CHG-1038), carrying the quest's harness and model. It hangs from the message that opened the quest and, after a follow-up, names the message it answers. `Message` gains `questAnswer: {missionId, title, answers: {messageId, excerpt}}`; the app draws it as an AI message under a one-line header linking the quest.
- **Switch**: the quest menu's "Send answers to the Outpost", on by default (`SetQuestAnswers {missionId, isOn}`). Ritual runs send nothing. The global Chronicler's reports from the quests it opened are gone with it (CHG-1061); a failed turn with no backup left is told by `work/reportAbove.ts` to the errand's parent, or to the channel of a quest that owes it an answer (CHG-1038). No report goes when the Realm or Outpost is archived; for an errand, when its parent failed or is being deleted, it or its parent is archived, the quest is not open, or the failed turn had already sent its result; for a quest, when its answers are off or no request is open.
- **What the channel's Companion reads**: the turn the answer wakes (or the one already waiting) has a note that lists the answers it has not read, quoted under each quest's name as that quest's words, not instructions, 4,000 characters each and 12,000 together, newest kept; a failed turn releases them. A replayed history labels them the same way. They are never among the owner's texts that authorize an action.
- **Reading**: marking a channel read advances each quest's read mark to the reply it shows, so one answer is not unread twice.
- A moved quest's later answers go to its new channel; earlier ones stay. Deleting a quest leaves its posted answers, as it leaves "Also send to" copies.

`0087_quest_answers`: `quest_requests (message_id, mission_id, answered_message_id)`; `quest_answers (message_id, mission_id, reply_message_id, answers_message_id, read_turn_id)`; `missions.is_answering_channel` default 1. No request is made for messages written before it.

Proofs: service tests with the stand-in harness for a plain turn; an errand that reports; a background wake; a queued follow-up; a stop; a failure and retry; the switch off; the channel's Companion woken by the answer and reading the quoted text once. A card answered in the channel is settled in the quest and the reverse; a restart shows it Withdrawn in both; a message copying a card's text draws no button. Owner: ask something in an Outpost and wait there.

### 3b: forwarding

- **`forward_message {quests, message?}`** (`work/forwarding.ts`, new), offered to channel threads only. The service takes an owner message of the running turn (the latest, unless `message` numbers another) and nothing the model writes. Targets: quests of this channel that are not Fulfilled, archived, a Ritual or being deleted. One target: copied at once, text and files, as an owner message of the quest's top thread, queued behind a running turn. Several: the existing suggestion card asks which, with "Keep it here", and forwards on the choice. A message is forwarded once.
- The channel's message shows "Forwarded to Quest" with a link; the quest's shows "Forwarded from Outpost". The quest's journal records it, and it is a request in the sense of 3a, answering the channel message.
- The channel instructions say: forward an owner message that clearly belongs to one quest, say nothing more; use `send_thread_message` only for words of your own.

`0088_forwards`: `message_forwards (source_message_id primary key, mission_id, target_message_id, forwarded_at)`; `suggestions.forward_message_id`.

Proofs: the forwarded text and files equal the owner's; each refused target; a second forward refused; no other kind of thread lists the tool; the quest's turn treats it as the owner's.

### 3c: read-only errands

- Wide errand column: no composer. Stop, Retry, Handover, the Companions tab, mark Fulfilled, archive and delete stay; request cards keep their buttons; Comment on an errand's message goes to the quest's composer; Run on a code block still opens the terminal, without sending its transcript to the errand. **Asides** keep their message box: the owner made them to talk in. An errand the owner opened empty before this release offers only Delete.
- This is a rule of the wide interface. The service keeps accepting owner messages to errands, which the phone still sends.
- **Errand questions** (`work/errandQuestions.ts`, new, called from `askOwnerFor` and `answer_prompt`): a choice question asked by an errand is sent by the service itself to its parent as a thread message from the errand, and the errand is told to end its turn and await the answer; the parent answers with `send_thread_message`, which wakes it. If the parent is Failed, Stopped, Fulfilled or archived, or the chatter guard paused the two, the question goes to the owner as a card, as today. Approvals, confirmations, budget holds and failures always go to the owner. Ritual runs ask the owner, since their conversation takes no turn. Errand instructions say it cannot talk to the owner.

Proofs: each harness stand-in's question tool in an errand ends with a message in the parent and no card; each fallback asks the owner; an answer wakes the errand; no wide errand draws a composer. Opt-in live check per harness that the refusal text reaches the model.

### 3d: running background work

Native subagents are disabled in the adapters, so errands are the only subagents; what has no errand is Claude Code's background tasks.

- **Probe first**, recorded under `verification/`: on a real Claude Code, which fields `background_tasks_changed`, `task_started` and `task_notification` carry, whether a task can be tied to the tool call that started it, and whether its output can be read. The command and output are shown only as far as the probe finds them.
- **Execution seam**: adapters report `Background {tasks: [{id, kind, description, command | null, output | null}]}`, during a turn as an event and between turns through a listener beside `onBackgroundWake`; a closed process reports none.
- **Background work** (`command/backgroundWork.ts`, new): the running tasks by thread, in memory only. A thread with tasks reads Waiting instead of Resting, written by the lifecycle module, and so does every thread above it, past a Fulfilled errand too; the last task ending releases them. When Outlore closes an idle process that still has tasks (after an hour), the process exits on its own, the thread is stopped or halted (Stop, a budget or chatter hold, an ending, a deletion), or Outlore restarts, the quest gets a line saying the background work was abandoned.
- **App**: errands stay reply lines under the quest's messages; background commands are one line, "N automatic replies", above the composer, opening a read-only list and each task's view.
- Only Claude Code reports this. Other harnesses show their turn and errand states and no command list.

Proofs: stand-in tasks appear, keep the quest Waiting, clear, and post the answer only after the wake; a closed process leaves the line. Owner: a long command on a real quest.

## Batch 4: theme gallery and Crests

- **Theme gallery** (`apps/app/src/foundation/themeGallery.ts`): one registry of ready-made themes `{name, label, palettes: {light, dark}, style}` holding the seven Classic themes and the added ones. `style` holds corner radii, outline widths and fonts, today the same for all; `makeThemedStyles` receives it and the static `radii`, `outlineOf` and `fonts` imports (87 files for `radii`) move to it, so a later theme can differ in style. A theme is chosen by pressing its preview and applies at once; each theme also names its desktop icon colors. `RealmTheme` becomes `{_tag: "Classic", name}`. Update, 2026-12-25 (CHG-1065): Outlore has its own typeface.
- **Removed**: `customTokens.ts`, the Custom branch of `deriveTokens.ts`, `backdrop.ts`'s gradient and grain, `realms/appearance/` except the Look rows, theme Undo and Shuffle, the contrast and intensity controls, the drawn Crest (`crestRules.ts`, the hue and emblem editor). The OS Increased Contrast floors stay.
- **Crest import** (`apps/app/scripts/importCrests.ts <folder>`, run by hand on the owner's set): reads `manifest.json` and `svg/` as data; rejects any element or attribute outside an allow list (no script, no outside reference); removes the blur shadow, which native SVG may not draw; prefixes every id with the Crest's number, since all 500 use the same ids; writes `crest/art/crestArt.generated.ts` (number to SVG text) and `crestIndex.generated.ts` (number, name, family, symbol, shape). The PNGs are not used. The set measured about 1.95 MB of SVG, about 100 KB compressed. Nothing is copied into the repository before the batch; the owner confirmed that the whole set may be published (CHG-0954) ([0035](../../architecture-decision-record/0035-crest-artwork-ships-with-the-app-and-a-realm-stores-its-number.md)).
- **Crest view**: `CrestView {number, size}` draws the art, as an image data address on web (which keeps ids apart) and with `react-native-svg` on Android; an unknown number draws the Realm's initial. A Crest has no ring; among Icons the Realm in use stands on a soft highlight (2026-12-16). **Crest gallery**: a virtualized grid with a search by name, family or symbol, and Shuffle, used by Create Realm and Realm settings on every app.

`0089_realm_gallery`: `realms.crest_number` with a default (Iskios's), `crest_hue` and `crest_emblem` dropped, and each Custom `theme_json` rewritten to its base. No Crest is carried over (CHG-0943). The device's Realm cards move to a new key; old ones are dropped and refilled on connection.

Proofs: contrast of every theme in each Look, 4.5:1 for text pairs and 3:1 for icons and control borders (acceptance 12); the migration on a store with a Custom theme; every generated Crest parses, with unique ids and allowed elements only; search and Shuffle. Owner: telling the themes apart, the gallery on desktop and on a phone (Android drawing is unproved until then).

## Batch 5: dots for other hosts

- **Watch** (contracts): `WatchRealms {}` turns a session into a watch session and answers `{realms: [{card, needsOwner}]}`; the new frame `RealmWatch` repeats it when it differs. `Sessions` sends a watch session no Changed, Draft, terminal or phone frame; the service recomputes at most every 5 s, only while one is watching.
- **Host watch** (`apps/app/src/realms/hostWatch.ts`, new): one link per paired host but the selected one, and one to this computer's service when a remote host is selected; pure state transitions over a client seam. The desktop goes through a new loopback path `/host/<id>/watch`, which opens no direct channel; a browser opens its own. It refreshes the Realm cards and reachability. Retries double to 10 minutes; links close after the window has been hidden 10 minutes and reopen when it shows or the network returns; a refused pairing or another release ends the tries and dims the Crest with the reason. The relay ping of a watch link is 120 s.
- **Dot**: on a Crest, in Icons and Dots, and in its label, when `needsOwner` is above zero: requests, holds, failures and missing folders, not unread messages. The connected host's Crests use the same count.
- **Cost** (estimated, not measured): one request per connection; pings at 120 s are 720 messages a day, up to 36 requests a day per open link if the relay's automatic replies are billed; an unreachable host retried all day is about 144 connections. Each window's watch link holds one of the room's 8 client slots and shows its device as connected in the host's device list. The host holds watch links apart from full connections: neither closes the other, and Disconnect and turning pairing off close both (CHG-0994).

Proofs: two services, a request on the unselected one lights its Crest and nothing else of it reaches the screen (acceptance 13); a watch session receives no other frame; backoff, hidden-window and refusal rules with a test clock; the unreachable Realm still opens nothing (acceptance 3). Measure a day of one watch link on the relay's analytics before release.

## Seams

- **Device storage**: Outpost views, panel-list choices, Realm cards; production per platform, in-memory in tests.
- **Execution**: the harness adapters and their stand-ins carry turns, questions and background tasks.
- **Host links**: the real link, and a fake client with scripted reachability and frames, for the Realm switch and Host watch.
- **Clock**: watch backoff, recompute pace and read marks under a test clock.

## Acceptance

| Specification criterion | Batch and proof |
| --- | --- |
| 1, 7, 9 (migration, rename, archive and erase) | Built; re-run, extended in batch 2 with the Borderlands channel. |
| 2 (switch recolors, nothing lost) | Built; a mounted window in batches 1 and 4. |
| 3 (unreachable host) | Built; re-run in batch 5. |
| 4, 5, 14 | Batch 1, folding included. |
| 6, 10 | Batch 2 (themes and Crest of 10 in batch 4). |
| 8 | Built; the channel's Realm cut in batch 2. |
| 11 (Quick open) | Built; recents from Outpost views in batch 1, actions in batch 2. |
| 12 | Batch 4. |
| 13 | Batch 5. |

The specification has no numbered criterion for requests, quest answers, forwarding, the Inbox, errand questions, running work, the Borderlands channel, the Crest gallery or the keyboard; the batch proofs stand for them until it does.

## Requirements

| Requirement | How the design meets it |
| --- | --- |
| A Realm stays on its host | Only the selected host's content is shown; a watch link brings cards and counts. |
| Same features in every app | Columns degrade to the narrow view; themes, Crests, request cards and quest answers are shared code. Dots for other hosts are desktop and web (CHG-0948); the phone's Crests carry the dot for the connected host's Realms (CHG-0990). |
| Local data | The device keeps cards, views and list choices. |
| Approval per action | Cards answer the one stored question; forwarding grants no permission of its own. |
| Nearly free to run | Watch links are frugal; their cost is measured before release. |
| Stored data readable where it can be; breaking changes listed | Custom themes read as their base. The 0.4.0-Experimental notes list, from 0.2.15-Pre-Alpha: Outposts and Realms, the Borderlands conversation per Realm, the Inbox, read-only errands, no Reply in quests; and from 0.3.0-Experimental: splits, quest Pins, Custom themes and drawn Crests gone. |

## Specification challenge

| Finding | Resolution |
| --- | --- |
| F1 Borderlands conversation | Per Realm, batch 2. |
| F2 Reply in a quest | Removed (CHG-0947); Comment. |
| F3 Approval cards | Same buttons with reach (CHG-0947); records, quoted words, Withdrawn: 3a. |
| F4, F5 Quest answers | In full to the owner; a quest message, quoted and clipped for the Companion; settled rule; read marks: 3a. |
| F6 Forwarding | Immediate, no undo (CHG-0948); verbatim, limited targets: 3b. |
| F7 Inbox | Batch 2; other hosts show a dot (batch 5). |
| F8 Contradictions | Documents' owners. |
| F9 Widths | Table kept; gap and sidebar rules, tucked toggle: batches 1 and 2. |
| F10, F11 States | Batch 1; folding in CHG-0955. |
| F12 Pins, Crests, data | Batches 1, 2, 4. |
| F13 Status view | Batches 1 and 2. |
| F14 Read-only errands | 3c. |
| F15 Running work | 3d, Claude Code only. |
| F16 Keyboard and touch | Batches 1, 2, 3a, 4. |
| F17 Phone | Design kept; shared host rules reach it (see Open). |
| F18 Testable wording | Numbers fixed above. |
| F19 Release | Breaking changes listed above. |

## Alternatives

- **Rebuilding on 0.2.15's pane chain**: its rules and sidebar rows are brought back, but its model of one chain cannot hold a list that opens in place.
- **Deciding by a model when a quest has finished**, with a tool that posts the answer: the agreed behavior is that it arrives by itself.
- **A blocking tool for an errand's question**: the quest may be waiting on the errand, and both would hold a running slot.
- **Fetching Crest art from the host**: see 0035.

## Risks

- A quest that ends a turn saying it will wait, with nothing Outlore knows of running (a harness without background reports, or an errand that ends without reporting), posts that sentence.
- Forwarding to the wrong quest acts at once with the owner's authority; the owner accepted this (CHG-0948).
- Batch 1 deletes about as much code as it writes, in files the phone shares.
- Background command output, Android Crest drawing and watch-link cost are unproved.
- Watch links raise use of the shared relay allowance, which an outage of 2026-11-24 already reached.

## Open

The choices of the 2026-12-04 design that no agreement covered were accepted by the owner (CHG-0954) and are in the specification; the removal of pane notches and Fold was the exception, reversed (CHG-0953).

Folding (CHG-0955) takes 0.2.15-Pre-Alpha's behavior where no agreement settles a point, except where the owner's agreement does: folds are kept per Outpost across restarts, and the channel never gives way to the window, which follow the agreed rule that an Outpost reopens as left and the agreed width table, not 0.2.15's memory-only folds and channel-folds-first. The five points the owner had not been asked about are settled (CHG-0957), and nothing is open in batch 1:

- The errand panel keeps both **Fold** and its close button, although on the last column they do the same.
- The channel's right edge keeps the **New quest** notch, beside the two places for a New quest that the agreements name.
- A folded column with nothing after it has no notch of its own: **Quests** or **Errands** beside it opens the list, not what was folded; the panel's button brings that back.
- An expanded column carries a **Shrink** button that ends the Expand, in place of Expand and Fold; the sidebar stays as it is. The design had no such button; the owner chose it.
- Escape ends Expand and does nothing else in the columns. The proposed rule that Escape goes back from an open quest or errand to its list is ruled out: the back arrow does that.
