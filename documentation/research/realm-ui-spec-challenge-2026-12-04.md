# Challenge of the Realm interface specification

Reviewed 2026-12-04 by a reviewer with no earlier context, read only (no tracked file changed).

Reviewed: [realm-workspaces specifications](../capabilities/realm-workspaces/specifications.md) and [draft](../capabilities/realm-workspaces/draft.md) as modified in the working tree (CHG-0931, CHG-0933 to CHG-0946), the [mockup](../art-direction/2026-12-04-sidebar-and-panels.html), the [Claude Projects research](claude-projects-2026-12-03.md), and the related [conversation-panes](../capabilities/conversation-panes/specifications.md), [mission-tracking](../capabilities/mission-tracking/specifications.md), [action-approval](../capabilities/action-approval/specifications.md), [requirements](../requirements.md) and [glossary](../glossary.md).
Code read at `76bb8d21` (branch `iterate/dev-hot-reload`) under `packages/service/src` and `apps/app/src`.

Evidence labels: **Proved** means read in code or documents, with the place named. **Reasoned** means inferred and not run. Nothing was run in a window; no test was executed.

## Summary

The agreed design holds together at the level of ideas, but three decisions collide with the data model, and four agreed behaviors have no safe or complete rule yet.

1. The Borderlands conversation is one per host in the code, while the specification makes it each Realm's main conversation (F1).
2. Read-only errands remove the only way an errand started by Reply can ever start (F2).
3. Approvals, relays and forwarding put model-written text and owner decisions into the Outpost conversation without a rule for who wrote what, what an answer grants, and what survives a restart (F3 to F6).
4. The Inbox is the Chronicle's attention feed under another name, and its History, global Chronicler conversation and cross-host reach have no home (F7).
5. The documents contradict each other in at least fifteen places (F8); several are stale lines of the revised specification itself.

Ranking: Blocker means the build cannot proceed or breaks a stated requirement; High means two builders would diverge or the owner is exposed; Medium means a missing state or rule; Low means wording.

## Findings

### F1 · Blocker · The Borderlands has one conversation per host, not per Realm

Place: specifications lines 26, 31, 66, 86, 96; glossary "Borderlands".
Spec line 66 says the Borderlands "opens and behaves as an Outpost does", and line 86 says the channel is the never-lost main conversation. Line 31 says the Borderlands' Chronicler conversation "belongs to the host and not to a Realm". These cannot both hold.
Proved: `ensureGuildmaster` (`work/guildmasterPlace.ts`) maps a null Outpost to the single channel key `'borderlands'`; `readChroniclerPlace` looks it up with no Realm; migration `0065` puts a unique index on `chronicler_channel`; `moveHostChroniclers` re-files these conversations under another Realm when a Realm is deleted. Quest lists are cut by Realm in the app (`useChannelListing`), the conversation is not.
Consequence: in Realm B, the Borderlands main conversation shows Realm A's messages, relays, forwards and approval cards. That breaks "Realm lore is read only by quests in that Realm" (acceptance 8) and the Realm boundary the owner bought with Realms. The channel's Companion also reads one history for two Realms.
Proposal: decide one of two. (a) Each Realm gets its own Borderlands conversation: key `borderlands:<realmId>`, a migration that splits the existing one into the default Realm, and line 31 reduced to the global Chronicler only. (b) The Borderlands has no main conversation: it is a quest list only, and a quest of no Outpost has no relay target. Recommended: (a), since the owner agreed the Borderlands behaves as an Outpost (CHG-0938).

### F2 · Blocker · A Reply on a quest message makes an errand that cannot start

Place: specifications lines 97, 98; conversation-panes lines 66, 98, 99.
Reply on a quest message opens an empty errand whose "own composer takes the first message, which wakes it". Errands are now read-only with no message box (CHG-0940). An empty errand therefore has no way to receive its first message.
Proved in code: `replyToMessage` with no text calls `openEmptyThreadByOwner` (`work/replies.ts`); the errand starter in the third pane (`shell/errandStarter.tsx`) is the other way in, and the spec removes buttons that make errands without saying what happens to it.
Proposal: Reply on a quest message does not open an errand. It becomes "Ask the quest to look into this", a message in the quest composer quoting the message, and the quest decides to open an errand. Reply in a channel keeps starting a quest (its composer is the quest's own, and quests are not read-only). Say it in line 97 and remove the Reply-to-errand rule from conversation-panes.

### F3 · High · Approvals in the Outpost: wording, scope of "Always allow", spoofing, restart

Place: specifications lines 96, 98; action-approval lines 26, 52.
1. "Word for word" is ambiguous. The stored question has a `summary` and a `details`. For a command it is `request.action` (written by the thread) and the exact command (written by the service); for a connector it is built from the catalog (`work/approvals.ts`, `askToolUse`). Action-approval says "plain language". Two builders will show different things.
2. "Always allow" saves a permission for the thread's whole workspace, so for the whole Outpost, or for the quest alone in the Borderlands (Proved, `policy/permissions.ts`, `insertPermission`). Giving that button in the Outpost conversation, away from the errand's context, lowers the care taken. Nothing says which buttons the Outpost card has.
3. A model-written relay (F4) or any message can contain text that looks like an approval card. Nothing says a card is app chrome bound to a question id and never message text.
4. Proved: at service start every open question is set to Withdrawn (`approvalsLayer`, "Provisional until recovery is settled"). After a restart the card vanishes from both places while the owner may believe it is pending; and an answer after the asking turn ended settles nothing.
Proposal: one card component, rendered by the app from the question record, with the thread's text shown as quoted text and the service's exact command shown separately, labelled. The Outpost copy offers Allow and Deny only, with "Always allow" kept in the quest or errand where the scope sentence is shown. A withdrawn question is marked "Withdrawn, the quest stopped" in both places, not removed. Add an acceptance line for each.

### F4 · High · The relay puts quest-written text into the channel Companion's own history

Place: specifications line 96 ("as a normal message from the AI", "does not wake the Outpost's Companion, since it already reads as the AI's answer"); CHG-0944.
Proved: the channel's Chronicler has tools that change the owner's setup: `act_on_mission`, `change_setting`, `create_outpost`, `rename_outpost` (`work/chroniclerToolDefinitions.ts`). They are guarded by "the owner's own message in this turn named that action", which is a real protection against a relayed text.
Reasoned risks that remain:
1. A quest reads web pages and files. Its closing message can carry hostile text. If the channel's Companion reads it as its own earlier answer, it is given more trust than a message from another thread (today such messages arrive as `sender_kind 'thread'`, not as the Companion's own).
2. The message shows "from the AI", but the model and harness shown on a message row are the quest's, not the channel's (`Message.model`, `Message.harness`); a mixed history confuses the reader and the channel's cheap Companion.
3. The relay adds every closing message to the channel's context. Chronicler runs on the cheapest model by design (`guildmasterPlace.ts`); long reports inflate cost and crowd out the conversation.
Proposal: store the relay as a message of its own kind (not from the channel's agent), shown with the quest's name and model in the header, and given to the channel's Companion as quoted data, clipped (for example 1,500 characters) with "Read the whole answer in the quest". Cap the Companion's reading of relays per turn.

### F5 · High · What exactly is relayed, answered and read

Place: specifications line 96; CHG-0944; replies.ts; guildmasterReports.ts.
Several rules are undefined, and the code gives constraints:
1. "The last message of each finished quest turn": Proved that quests also wake on background tasks and on children's reports (`claudeTurn.ts`, `task_notification`), each ending a turn. Every wake would post to the Outpost. Rule needed: only turns that answer an owner message or the opening request.
2. "It always answers the message that opened the quest": that message is the thread's anchor (`threads.anchor_message_id`). Proved that a message has at most one reply (`replyToMessage`), that quests opened by Chronicler's proposal anchor to the proposal message, not to the owner's, and that a quest started by hand copies its first message as its anchor. A forwarded message (F6) is not an anchor. So the answer to a forwarded or follow-up message lands under an old message far up the conversation. Rule needed: the relay is always posted at the bottom of the channel, naming the message it answers (quoted first line), whatever the anchor.
3. Two mechanisms would overlap: `reportToGuildmaster` already tells the global Chronicler once per quest it opened, and wakes it. Decide that the relay replaces it for channels, and keeps it for the global conversation only.
4. Unread: Proved that reading is per thread (`thread_reads`, `markThreadRead`). Reading the relay in the channel does not clear the quest's unread reply, so the Inbox keeps counting it. Rule needed: opening the channel at the relay clears the quest's unread items it covers.
5. A quest moved to another Outpost: `placeQuestOrigin` moves the anchor into the new channel (Proved, `questMoves.ts`); later relays go to the new channel; earlier ones stay. Say so.
6. Off switch: "switch this off for a quest" has no place in a screen. Proposal: the quest menu, default on, stored on the quest.
Proposal text: "At the end of a turn that answers a message from the owner, Outlore posts the quest's last message at the bottom of its Outpost's conversation, under a header naming the quest and the message it answers."

### F6 · High · Forwarding a message to a quest "without asking"

Place: specifications line 100; CHG-0937.
1. "Clearly belongs" is a model judgement with no test. A wrong forward sends the owner's words, possibly a destructive instruction, into a quest that has write access to a folder and standing permissions. It cannot be undone, only stopped.
2. Proved: today Chronicler may message any quest's top thread with `send_thread_message` (`errandToolDefinitions.ts`); the receiving quest sees a message from another thread, not the owner. Whether the quest treats it with the owner's authority is not specified. Standing permissions and "the owner's own message in this turn" guards are keyed to the owner's messages.
3. A forwarded message in the channel is not the quest's anchor, so the "one reply per message" rule and the relay (F5) need a defined link.
4. Eligible targets are unspecified: Fulfilled, Archived, Failed, running, in the Borderlands, in another Outpost.
Proposal: forward only to an open quest of the same Outpost; show at once under the owner's message "Forwarded to Quest X, Undo" for the minute before the quest is woken, or deliver it as an owner message (not a thread message) and mark it "Forwarded from <Outpost>" with the quoted original kept in the channel. When more than one quest could fit, or the quest is running a turn that touches files, ask. Add the forward to the quest's journal.

### F7 · High · The Inbox: what it holds, how it differs from the Chronicle, where History went

Place: specifications lines 60, 78; CHG-0943; glossary "Chronicle"; conversation-panes line 46.
Proved: the Chronicle feed (`work/chronicle.ts`, `shell/chronicleFeed.ts`) already has the attention part (Failed, Waiting for an answer, unread Replies) and a routine part (Outpost opened, Quest started, Finished, Archived, Moved), and `readChronicle` already takes a Realm. The Inbox as written is the first part only. Open points:
1. Items: approvals, questions, failures and unread messages are listed; budget holds and a missing workspace folder are Attention states too (mission-tracking) and are not listed.
2. Row action: "each row opening its Outpost" is too coarse. A row must open the quest or errand and scroll to the request.
3. The routine History tab has no home: the Archive button says "Archive and history" but history is undefined. Quick open still lists "Open the Chronicle" (line 78).
4. The global Chronicler conversation: Proved that a Chronicle Reply starts a quest in the Borderlands of the Realm replied from (`replies.ts`). If the Chronicle is gone on desktop, nothing opens the global conversation; line 29 and 31 refer to it. Decide: reachable from the Workshop menu, or retired.
5. Several hosts: a Realm of another host is not connected, so its approvals wait unseen. Specifications line 27 and 169 exclude a cross-host Needs you list. An approval that waits for days on the Mac mini while the owner works on the laptop is the worst case of the product. Proposal: each Crest of the bar carries a count dot from its last card, and the host sends a push (as the phone has).
6. The count: the Chronicle badge counts unread items; the Inbox "how many items wait" does not say whether a read request still counts. Proposal: count open requests plus failures plus unread results, and say it.
Proposal: the Inbox is the Chronicle's "Needs attention" and "Unread" filters for the current Realm, with History moved under the Archive button as a tab named History, "Open the Chronicle" renamed, and the global Chronicler under the Workshop menu. The phone keeps the Chronicle, which is the same feed with History.

### F8 · High · Contradictions between and inside the documents

Each line below names both places; the right side is stale unless stated.

1. Specifications line 101 "whether the quest and the errand keep a column each is open again" against lines 91 and 109 (three columns, CHG-0941). Stale.
2. Acceptance 6 "The Outposts view lists no quest or errand" against line 65 (arrow unfolds quests and errands, CHG-0943). Stale.
3. Line 85 "whether quests also show in the sidebar is open" against line 65. Stale.
4. Line 94 "expand fills the window" against line 86 "the channel is never lost" and against the mockup ("widens and keeps the Outpost visible, narrower", its notes). Decide: expand hides the channel, with a visible way back, or not.
5. Line 78 Quick open "New quest in an Outpost ... Open the Chronicle" against lines 60 and 96.
6. Line 85 and 65 (drag a quest to another Outpost) against mission-tracking lines 35, 209, 212 (drag "does not return", the owner, 2026-12-02). The spec overrides it; mission-tracking is not updated, and its move confirmation and "refused while a thread runs" still apply (Proved, `moveQuest`). Say that a drag opens the confirmation and that a running quest cannot be dropped.
7. Glossary "Chronicle ... across realms" against specifications line 27 (per Realm). Glossary "Pane ... up to 4 columns and 2 rows" and "Arrangement" are stale.
8. Glossary "Borderlands ... own lore and global lore" and mission-tracking line 32 "no shared lore" against specifications line 116 "lore of a Realm is read by ... Borderlands".
9. Line 98 and 99 (errand read-only) against conversation-panes lines 66 and 99 (an errand's composer takes the first message).
10. Line 97 "Reply ... shows only on hover" against mission-tracking line 209 (hover-only controls always show on touch) and line 247 (also on keyboard focus). See F16.
11. Line 96 "no button makes an errand" against line 97 "Reply stays" (Reply makes an errand).
12. Action-approval "plain language" against line 96 "word for word" (F3).
13. Requirements "Same features in every app" against line 98 ("on desktop and web") and line 124 (phone unchanged, so it keeps its errand composer and creation buttons).
14. Line 94 button "marks it Fulfilled" against mission-tracking line 82 (Mark as done keeps its label) and 86 (Done stays).
15. Header lines 3 to 5: "ships in 0.3.0-Experimental" and "CHG-0933 to CHG-0939" while the work is CHG-0933 to 0946 in 0.3.1-Experimental; draft lines 32 and 36 still call Q44 and the status defaults open.
16. Mockup: starts on "2 columns", labels the sidebar "Chronicle" not "Inbox", keeps a channel History tab and an "Outpost" tab absent from the Borderlands, labels a card "(proposal)". It is a sketch, but the owner approved it by trying it.

### F9 · Medium · Widths and the default window

Place: widths table, lines 105 to 112.
1. Proved: the Electron window opens at 1200 px and has no minimum width (`apps/desktop/src/main.ts`). At 1200 px the sidebar is "tucked away", so the owner's default window hides the Crests, the Inbox and usage. Proposal: tucked, but the sidebar toggle carries the Inbox dot and the current Crest.
2. The 820 to 1170 row shows the channel and the last panel, and "an open errand stands in the quest panel's place". The quest conversation then leaves the screen while its errand is read, which contradicts line 88 ("switching errands never replaces the quest's conversation") and the Claude Projects model the owner chose. Proposal: at that width show the quest and the errand panel only when the owner opened them, and fold the channel to a notch with its own dot.
3. Three columns of 380 px plus gaps and borders reach 1,170 px only with zero gap; Islands adds a gap and radius. Say that the limit is computed with the Islands gap (Reasoned).
4. Acceptance 13 tests the table at "each width" but not the in-between drag of the window or a sidebar docked while narrowing.

### F10 · Medium · The panel state machine

Place: lines 87 to 92, 67, 85.
Undefined, and two builders will differ:
1. Quest panel hidden with a quest open: where does the errand button and its dot live? Proposal: the channel's quest-panel button carries the dot when hidden.
2. Switching quest: does the errand panel show the new quest's list, or its last open errand? The research (section 3 D) says the list; the spec line 90 says only open or closed.
3. Memory: line 67 and 85 say each Outpost remembers what was open, per device; line 90 says the errand panel's open state is the same for all quests. Choose: per Outpost and per device for open quest, global for the panel's open state.
4. Opening a quest from the Status view, Quick open or the Inbox while the channel shows another Outpost: does the channel switch? Proposal: yes, always, so the channel is always the quest's own Outpost.
5. A quest or Outpost archived, deleted (an empty quest is deleted by archive), moved, or erased while open: the panel shows "This quest is archived", with Restore, and goes back to the list. Proved: Archive of an empty quest deletes it (mission-tracking line 105).
6. Rituals: a Ritual is a quest-like row with runs, and `ritualRun` is a thread kind (`threadKind.ts`). The three-column layout says nothing about Ritual runs, asides, Companion threads or legacy sub-errands. Proposal: runs list in the errand panel, read-only like errands; asides and Companion threads never appear.
7. Quest or errand list rows: "one line of latest news": the last message clipped, or the thread's own status line? Say which, and the clip length.

### F11 · Medium · Missing states

1. Realm with no Outpost: the Outposts view shows only the Borderlands and a "New Outpost" row; say so. A new Realm opens on its Borderlands conversation.
2. Empty lists: the mockup shows some; the specification shows none. Provide the texts for no quest, no match for the search, every status hidden, nothing in the Inbox.
3. Unreachable host: the sidebar of an unreachable Realm shows nothing but "unreachable, retry" (line 40); keep the Inbox row and the last cards? Proposal: nothing but the retry, as the requirement says.
4. A host that was reachable and drops while an approval card is open: the buttons disable and say "Reconnecting".
5. Realm deleted or archived while it is the open one, and the last Realm: after deletion go to the first Realm in the order.
6. A pinned Outpost that is archived: leaves the list; restored it is pinned again (Proved, `work/pins.ts`: the pin is hidden while archived, not cleared).
7. Several hosts: the Realm cards of an old host carry a Crest id; see F12.

### F12 · Medium · Pins, order, Crests and the data model

1. Proved: Outpost order uses `position` (`work/workspaces.ts`), pinned uses `pinned_at` (`work/pins.ts`); mission-tracking line 211 says "pinned first, then the most recent". The spec says "pinned and reordered by dragging". Rule needed: pinned first, then manual order, new Outposts at the top or bottom. Acceptance 10 says "first on every device", which holds since the pin is on the host.
2. Proved: `missions.pinned_at` (quests) stays in the table once quest pins go; decide to ignore it, and never show it.
3. Proved: `realms` stores `crest_hue` and `crest_emblem` NOT NULL (`realmStoreMigrations.ts`). The Crest gallery needs a Crest id from the 500, so a migration and a card field. The owner's purge means no data migration, but the code must handle an unknown or missing Crest id, since other hosts' cards and older hosts send the old fields: show a plain monogram.
4. The 500 SVG files are 1.9 MB (draft). The web and phone apps need them or a small preview set plus a manifest for the name search; where the files live (app bundle, not the host) must be said, since the host serves Realm cards only.
5. "Each Crest keeps its colors, whatever the theme" and the 3:1 rule: acceptance 12 tests text and control borders, not a Crest on the sidebar surface in every theme and Look. Reasoned: a dark Crest on a dark theme can vanish. Proposal: a thin neutral ring behind each Crest, tested for 3:1.
6. "A few more [themes] inspired by Crest Browser's" (line 48) against "no Crest Browser artwork" (line 46): make clear it is colors only.

### F13 · Medium · The Status view

1. Statuses are roll-ups (mission-tracking): a quest Waiting because an errand is Underway, and that errand Underway, show as two rows in two groups for one piece of work. Say whether an errand row appears when its quest is listed, or only under its own status with its quest's name.
2. Where the show and hide choice is stored: the mockup keeps one per list; the spec says "as the Status view does". Proposal: per device, one setting per list kind (sidebar, quest panel, errand panel).
3. Group order and counts: group order should follow the urgency ranking (mission-tracking line 80); the count should include hidden-by-filter items or say it does not.
4. "Fulfilled is folded": folded state per device and kept across restarts or reset each open? Say.
5. The names (Resting, Underway, Fresh, Stopped) are the product's; confirm that the owner reads them in the panel headers as in Claude Projects ("Working", "Idle").

### F14 · Medium · Read-only errands

Place: line 98, CHG-0940.
1. "An errand's questions are answered by its quest": Proved that no such path exists. A harness question (`AskUserQuestion`) goes to the owner through `askOwnerFor` and holds the thread in Attention (`work/askOwner.ts`, `harness/claudeChoices.ts`); the argument list that disables tools turns off only `Agent` and `Task`. A routing step is new work: either the question goes to the quest's Companion as a message, or the tool is disabled for errands. Say which.
2. The owner can only Stop. A wrong errand cannot be corrected, except through the quest, and a quest that is Failed, Fulfilled or Archived cannot relay it. Proposal: the menu offers "Tell the quest" that opens the quest composer with the errand quoted.
3. The Companions tab of an errand (model, effort) stays in the mockup. Decide: kept, since it is a setting and not a message.
4. Phone: the spec says desktop and web only. Same features in every app (requirements) says the phone gets read-only errands too, or the exception is recorded.
5. "Errands are expected to do their work without needing the owner" is a hope, not a rule. State what happens when an errand needs a decision that is not an approval: it fails with a reason, or asks its quest.

### F15 · Medium · Running work and the harnesses

Place: lines 99 and CHG-0941; draft technical notes.
Proved: Claude Code's background tasks arrive as `background_tasks_changed` (`harness/claude.ts`, `claudeTurn.ts`) and the other harnesses are not probed (the draft says so). Outlore uses only their count. The promise "background command ... shows ... and can be opened read-only" therefore holds only for one harness. Proposal: for harnesses without it, the quest shows "work is running" from its own turn state and no command list; write that as the rule, and add an acceptance check per harness. "If wanted" has no meaning for a test: define it as "one line above the message box that opens a list".

### F16 · Medium · Accessibility and keyboard

Nothing in the specification covers it, and several agreed choices harm it.
1. Reply on hover only: a keyboard user and a touch device (a tablet in a browser, the phone) never see it. Mission-tracking already has the rule (hover controls show on touch and on keyboard focus, CHG-0497); apply it, or the by-hand way does not exist on touch.
2. Drag to reorder Outposts and to move a quest: needs a keyboard and touch alternative (a "Move to" menu, which the quest panel's Outpost row already is) and a live announcement.
3. Three columns: define tab order (sidebar, channel, quest panel, errand panel), a shortcut to focus each column, focus going to the opened panel and returning to the row when it closes, Escape for back, and the back arrow having a name that says where it goes.
4. Approval cards: a live region announcing a new request, and the Allow and Deny buttons reachable by keyboard from the Inbox.
5. Status shown by dot colour only: each group has its name and count (good); rows outside the Status view have a dot without a text name.
6. Foldable groups: `aria-expanded` is in the mockup; keep it in the build. Reduced motion for the unfolding.
7. Crest buttons: each needs the Realm name as its label, and Dots mode (no icon) needs the same.
8. Acceptance: add one line per item above, since the current acceptance has none.

### F17 · Medium · The phone

Place: lines 122 to 127.
1. The phone has no Outposts|Status switch, no foldable groups, and keeps its Chronicle. It gets the relay, forwarding and approval cards in the channel because they are host rules, so say how the phone's channel shows an approval and how Back from a relay header returns.
2. "Same bottom row as on the desktop" includes the Archive button? Say so.
3. Hand-made quest and Ritual on the phone: the buttons exist today; the spec removes errand buttons only on desktop and web. Say whether the phone keeps New errand.
4. The pane sheet and quest pins go; the phone's Quick open actions list changes with line 78.
5. Hover Reply: on the phone Reply must always show.
6. The Dots/Icons setting and the host management move to the Workshop (already in the spec).

### F18 · Medium · Statements that cannot be tested, or that two readers implement differently

Each row names the phrase and a testable wording.

| Phrase and place | Problem | Proposed wording |
| --- | --- | --- |
| "clearly matching" (line 100) | model judgement | The channel forwards only when exactly one open quest of the Outpost matches and asks otherwise (F6) |
| "small header naming the quest" (96) | size, content unspecified | "Quest name, model and time, one line, 12 px, a link opening the quest" |
| "told apart at a glance" (48) | subjective | Each pair of themes differs in background by at least 20 in OKLab lightness or has a different hue family |
| "if wanted" (99) | untestable | one line above the composer that opens the list |
| "mostly as in Pre-Alpha" (CHG-0942) | undefined | list the Pre-Alpha rules that change: none beyond lines 83 to 101 |
| "latest news line" (93) | which text | the last agent message, first line, 90 characters |
| "approx. widths" (105) | tolerances | exact thresholds written as constants and tested; only 820 exists today (`shell/shell.tsx` `sidebarBreakpoint`), 1170 and 1400 are new |
| "pressing an Outpost opens it as it was last left" (67) | which parts | the open quest, the open errand, the quest panel and errand panel states, the tabs |
| "folded by default" (65) | per restart? | folded on first open, then kept per device |
| "the owner can switch this off" (96) | where | quest menu, per quest |

Acceptance gaps: nothing tests approvals in the Outpost, the relay, forwarding, the Inbox, read-only errands, Reply, the Borderlands conversation, the Status defaults, the Crest gallery, pinning order, or the keyboard. Add them with the rules above.

### F19 · Low · Release and process

1. Specifications line 159 names 0.3.0-Experimental release notes; the work is 0.3.1-Experimental and 0.3.0-Experimental is hidden. The breaking changes to list are different (Crests purged, Custom themes removed, splits and quest pins removed).
2. The blueprint still describes the splits (line 173 says so); the build must not start from it.
3. "A pinned quest" data and "Arrangement" saved layouts remain on devices: say they are ignored and deleted at first start.

## What was proved and what was not

Proved by reading code: F1 (channel keys, unique index, listing by Realm), F2 (empty errand path), F3 point 2 and 4, F4 tool list, F5 points 1 to 5, F6 `send_thread_message`, F7 Chronicle contents and Realm filter, F9 point 1, F12 points 1 to 3, F14 point 1, F15.
Proved by reading documents: all of F8.
Reasoned only: injection and trust effects of F4 and F6, the Crest contrast of F12, the accessibility needs of F16, the phone effects of F17.
Not done: no window, test or command was run; no behavior was reproduced; the mockup was read as source, not opened.

## Ten questions for the owner

Written for someone who does not read code. Each changes what is built.

1. Each Realm's Borderlands: should each Realm have its own "no Outpost" conversation (recommended, one more migration), or should the Borderlands be only a list of quests with no conversation? Today there is one shared conversation for all Realms, which would mix Personal and Pro.
2. A Reply on a message inside a quest used to start an errand that you then typed into. Errands now accept no typing. Should that Reply become "ask the quest to look into this" (recommended), or should it be removed?
3. When an approval appears in the Outpost conversation, should it offer Allow and Deny only, with "Always allow" left in the quest or errand where its scope is explained (recommended), or all three buttons everywhere? "Always allow" covers the whole Outpost.
4. The quest's closing message arrives in the Outpost. Should it be a clipped copy (about 1,500 characters) with "Read the whole answer in the quest" (recommended, cheaper and safer), or the full text?
5. Should it arrive after every turn, or only after a turn that answers something you wrote (recommended)? A quest also wakes up by itself when a background command ends, and each wake would otherwise post a message.
6. When the channel forwards your message to a quest without asking, should it keep it undoable for one minute with a visible "Forwarded to X, Undo" line, and only ever pick an open quest of the same Outpost (recommended)? Or forward with no limit?
7. The Inbox: should it be exactly what needs you (requests, failures, unread results) for the current Realm, with the old Chronicle history moved under the Archive button, and the global Chronicler conversation moved to the Workshop menu (recommended)? Or should the old Chronicle stay in some form?
8. An approval waiting on another computer's Realm is invisible while you work in a Realm of this computer. Should each Crest show a small dot when its Realm needs you (recommended), even if the details only load when you switch?
9. When you expand a panel, should it hide the Outpost conversation (as in Pre-Alpha, but then you lose "never lost"), or stay beside a narrower channel (as in the mockup, recommended)? And on a window of 820 to 1170 px, may the quest conversation leave the screen while you read an errand?
10. Reply on hover only: keyboard and touch users never see it. May it always show on a touch device and on keyboard focus (recommended), as every other hover control in the product does?
