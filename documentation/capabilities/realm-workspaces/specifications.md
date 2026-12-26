# Realm workspaces

Revised 2026-12-03 and 04 (CHG-0931, CHG-0933 to CHG-0950), for 0.4.0-Experimental. All five batches are **built and checked by tests** (CHG-0974 to CHG-0992, and CHG-1019 for the verdict of each acceptance line): the three columns with folding, the wide sidebar with the Outposts and Status views, per-Realm Borderlands channels and the Inbox, the channel as main conversation, the theme gallery and the owner's 500 Crests, and the needs-you dot of other paired hosts. The revision is **not proven overall**: nothing was seen on a running window, a phone or a second computer, and the live checks and the Human acceptance paragraph below are the owner's ([proof](../../verification/2026-12-15-realm-workspaces-revision.md)). 0.3.0-Experimental still has the splits, Pins of quests, Custom themes and drawn Crests. What is still being settled is in the [draft](draft.md).
Status of the first agreement: agreed 2026-12-01 (CHG-0863 to CHG-0868); host service, reactive theme, Crest, Realm sidebar, Quick open, and Arrangement modules are built and unit-tested across five batches (CHG-0870 to CHG-0889), `RealmSidebar` (docked, overlay and Islands), the Crest pill on the desktop and wide web, per-Realm lists and per-(host, Realm) locations are wired into the app (CHG-0890), as is Realm management (creating a Realm, its settings in the Workshop, deleting, restoring and erasing, and lore at the Realm scope, CHG-0893), and the sidebar carries the agreed options-3 look with Quick open mounted on the desktop and wide web (CHG-0891: one usage ring in the header, the floating dock, and the `SearchErrands` errand search), and the split panes, the saved Arrangements and the Pins' pane map are wired on the desktop and wide web (CHG-0892), and the phone layout carries the capability into the narrow shell (CHG-0894: the Realm's side menu with the Crest pill and the Workshop button, the current Realm's Crest in the top bar, the full-screen Quick open sheet, one pane at a time with a sheet listing an Arrangement's panes, and the Android Look following the system), while live desktop and Android checks remain.
The Realm, Outpost and sidebar part shipped in 0.3.0-Experimental (CHG-0907 lists what differs from the earlier releases); this revision ships in 0.4.0-Experimental (CHG-1019 lists what it breaks).
Open items and proposals are in the [draft](draft.md); the design is in [0030](../../architecture-decision-record/0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md) and [0031](../../architecture-decision-record/0031-the-theme-is-reactive-so-a-realm-switch-recolors-the-app-at-once.md).
Technical design: [blueprint](blueprint.md).
This capability replaces in part [mission-tracking](../mission-tracking/specifications.md) and [conversation-panes](../conversation-panes/specifications.md).

## Problem and outcome

The sidebar nested realm, quest and errand, a host menu sat above everything, and four global themes gave no sense of place.
The owner wants a browser-like workspace switcher: a **Realm** (such as Personal or Pro) is a top-level workspace on one host with its own Crest, theme and Look, holding **Outposts** (formerly realms).
Success is that switching Realm changes host, colors and content in one press, that the sidebar stays a short list the owner can also read by status, and that an Outpost comes back as it was left.

## Agreed behavior

Terms are in the [glossary](../../glossary.md): Realm, Outpost, Crest, Pin, Borderlands.

### Realms

- The hierarchy is Realm, Outpost, quest, errand.
- A Realm has a name, a Crest, a theme and a Look, and lives on one host: the host it was created on. It never moves to another host.
- When the owner creates a Realm, they choose its host (this computer, or a paired host) and may add a host from there. The host menu at the top of the sidebar no longer exists; hosts are listed and managed in the Workshop.
- The first start after the update creates one Realm named **Iskios** on the host, holding every existing Outpost and every quest of no Outpost. Nothing else changes for the owner's data.
- Each Realm has its own Borderlands: the quests of the Realm that belong to no Outpost, with its own conversation.
- A Realm's name is unique on its host. The Realm's Chronicle and Inbox show only that Realm's updates and reminders.
- The owner manages a Realm in the Workshop's Realms section: its name, Crest, theme and Look, its place among the Crests, its default Companion, its presets (for each tier Chronicler picks from, the Workshop's Companion or the Realm's own), its connectors and the Rituals of its Outposts (CHG-0893).
- A Reply in the Chronicler's conversation with no Outpost chosen starts its quest in the Borderlands of the Realm the owner replies from (CHG-0893).
- The owner can rename and reorder a Realm, and delete it. A host always keeps at least one Realm, so the last one cannot be deleted. Deleting a Realm that holds anything first shows a warning with the counts of its Outposts, quests and lore entries, Rituals and archived content included, and asks to confirm; the delete carries those counts, so a Realm that gained content since the warning is left alone and the warning is shown again; an empty Realm is deleted at once. Deleting a Realm that holds content archives it with its Outposts and quests, so it can be restored whole from the Archive; erasing it for good is a second, explicit step there. A Realm whose Borderlands conversation holds a message counts as holding content, so it is archived rather than deleted at once (CHG-0954).
- The conversation an earlier version held outside every Realm, the global Chronicler's, is closed (CHG-1061): its messages are kept, nothing writes to it or runs it, and no screen shows it. It still belongs to the host and not to a Realm: when the Realm it is filed under is deleted or archived it moves to another active Realm, it never counts as its content, and erasing a Realm never removes it. An Outpost's Chronicler channel goes with its Outpost.
- While something in an archived Realm is being erased, restoring that Realm and erasing it a second time are refused.
- Erasing applies to the archive the owner is looking at: it is refused when the Realm has been restored since, even if it was archived again.

### Switching Realm

- The Crests of every known host's Realms are in a row in the bar fixed at the bottom of the sidebar, between the Workshop button and New Realm. Search is the first row of the sidebar; it opens Quick open (CHG-1067: the bar held Lore's and the Archive's buttons, and Search was a field).
- Choosing a Crest of the connected host changes the sidebar content, the theme and the Look at once, with no reload and without losing what is open in the other Realms.
- Choosing a Crest of another host switches to that host: open work is closed and the host's link opens.
- On desktop and web the app keeps a light connection to every paired host, and each Crest carries a dot when its Realm needs the owner; what the window shows is still the selected host's alone. Unread messages alone do not light the dot, and the link to another host closes once the window has been hidden for ten minutes, reopening when it shows (CHG-0954). The phone app keeps no such connection: its Crests, in the Realm sheet, carry the dot for the Realms of the computer it is connected to (CHG-0990, CHG-1070).
- A Crest whose host is unreachable is dimmed with a mark. Opening it says the host is unreachable and offers a retry. The app never shows another host's content in its place ([requirements](../../requirements.md): A Realm stays on its host).
- The Crests of hosts that are not connected come from the Realm cards the device last saw; a Realm created on a host the device has never reached does not appear.
- The bar shows the Realms as **Icons** (each Realm's Crest) or as **Dots** (one small dot per Realm, the current one filled), a setting of the device in Look and feel with Icons by default; among Icons the current Realm's Crest stands on a soft highlight, with no ring (owner, 2026-12-16); hovering a dot names its Realm, and an unreachable Realm's dot is dimmed like its Crest.

### Crest and theme

- A Realm's Crest is picked from a gallery of the owner's own heraldic Crests, searchable by name, with Shuffle. Each Crest keeps its own colors, whatever the theme. There is no Crest builder, and no Crest Browser artwork. In **New Realm** the gallery shows two rows, starting with the Crest held, with the search and Shuffle under them; the theme and Look are folded under **Theme and Look** (CHG-1084).
- A Realm has its own theme and its own Look (light, dark, or following the system).
- The theme is picked by pressing its preview in one gallery of ready-made themes: **One**, **Iskios**, **Black & white**, **Catppuccin**, **Rosé Pine**, **Flexoki** and **Tokyo Night**, told apart at a glance, and three more in the directions of Crest Browser's Midnight, Ocean and Linen (**Deep Night**, **Tide** and **Parchment**), colors only; the owner keeps all three, and will sort the themes after the next release from use (CHG-0990). There is no Custom theme and no hue, intensity or contrast control; a Realm that had a Custom theme shows its base theme. Update, 2026-12-25 (CHG-1065): **Outlore** stands first in the gallery, the only theme with its own typeface.
- State colors (running, waiting, failed) never take the tint.
- The Islands and Flat layouts and their settings stay a setting of the device, not of the Realm.
- Choosing a theme shows at once.
- Every ready-made theme stays readable in each Look: text on its surface reaches a contrast ratio of at least 4.5:1, and icons, borders of controls and large text at least 3:1.

### The sidebar of a Realm

From top to bottom:

1. The Realm's name and its host.
   - **New quest** (CHG-1072), the sidebar's main button under them, starts an empty quest and opens it: in the open quest's Outpost while the sidebar lists that quest (an archived one does not count), else in the Outpost whose page is on show, else in the Borderlands. A refusal is shown in the sidebar.
2. **Search**, a row that opens Quick open (⌘K). Update, 2026-12-25 (CHG-1067): it was a search field.
3. The **Inbox**, with how many items wait: what needs the owner across the Realm's Outposts (approvals, questions, budget holds, failures, a missing folder, off-topic suggestions, paused exchanges between agents, unread messages), each row opening the exact quest. It lists what needs the owner under **Needs you** and unread messages under **Unread** (the owner included this on 2026-12-16), filtered by **All**, **Needs you** or **Unread** (CHG-1071: the filters take the place of the header's counts). A row shows the mark of why it is there, its title, one line of what it asks or says (for a hold, why it waits), its Outpost and how long ago (the phone leaves the Outpost out); the button that leaves the preview for the row's own place says **Open quest**, **Open errand**, **Open Outpost** or **Open Borderlands**. It replaces the Chronicle on desktop and web; the Chronicle's history moves under the Archive button. The phone's Inbox tab lists the same (CHG-1070).
4. **Lore**, **Reserves** and **Archive**, each a row with its icon and name, filled while its page shows (CHG-1067).
5. The **Outposts** heading, with a switch between two views, **Tree** and **Status**. "The Outposts view" below is the one the switch now names Tree.
6. Usage: the budget meters when limits are set, and the providers' marks with their status dots, whose limits show on hover, as in 0.2.15-Pre-Alpha.
7. The bar: the Workshop, a button with its icon and name, the Crests (to switch Realm), and New Realm. The sidebar toggle is not in the bar: while a docked sidebar is shown it is the round handle on the sidebar's edge, and otherwise the top bar holds its button (the owner, 2026-12-16). Update, 2026-12-25 (CHG-1067): Lore and the Archive moved from the bar to the rows above.

- The **Outposts** view lists every Outpost of the Realm, pinned Outposts first, each with its colored status dot, and holds a way to make a new Outpost. As in 0.2.15-Pre-Alpha, each Outpost has an arrow that unfolds its quests and errands underneath, folded by default; pressing the name opens the Outpost, and a quest can be dragged onto another Outpost. Update, 2026-12-25 (CHG-1064): this dot, and a notch's, is the state's [mark](../mission-tracking/specifications.md#mission-state).
- The **Borderlands** stands apart below that list, under a dividing line. It is the Realm's permanent place for quests of no Outpost, opens and behaves as an Outpost does, and cannot be removed, renamed, pinned or moved.
- A quest's row in the tree ends with how long ago it last moved, or "needs you" while it waits on the owner, and a dashed trail ties the quests' marks to their Outpost (CHG-1067).
- Pressing an Outpost opens it as it was last left on this device: a quest that was open is still open.
- The **Status** view groups the Realm's quests and errands under the status names of [mission-tracking](../mission-tracking/specifications.md#mission-state). The owner can show or hide any status, Fulfilled and Archived included; a row there has no status dot. At first every status shows except Archived, Fulfilled is folded, and a group with nothing in it is not listed.
- Lore has its own row, as Reserves and the Archive do; no menu stands behind the Workshop button (the owner, 2026-12-15).

### Quick open

- **Quick open** is a window centered over the panes, like a browser's new tab, opened by the Search row, by ⌘K and by ⌘T.
- Its field searches the quests, errands and Outposts of the current Realm by name; with an empty field it lists up to five quests of the Realm that need the owner (waiting or failed) under **Needs you**, then the recently opened ones, then the actions (CHG-1071).
- Each row shows the item's state mark, title and Outpost; Enter opens the item, or switches to it when it is already open.
- Quests of the host's other Realms come after the current Realm's, each with its Realm's Crest, and opening one switches Realm.
- The Realms of other hosts are listed by name only, from their cards, and opening one switches host; their quests are not searched: the light link to another paired host only says which of its Realms need the owner.
- The actions are New quest, New quest in an Outpost (which turns the list into the Realm's Outpost chooser), Open the Inbox, Open the Archive, Open Lore and Open the Workshop, each with its shortcut.
- On the phone, Quick open is a full-screen sheet opened by the search button of the Inbox tab. A narrow window names no shortcut beside its rows, and its rows are as tall as a finger needs (CHG-1071).

### Panes and Pins

- On the desktop and wide web the panes are the Outpost's channel, a quest and an errand, at most three, with the rules of [conversation-panes](../conversation-panes/specifications.md) as in 0.2.15-Pre-Alpha except as below. Free splits, split down, dragging to a pane's edge, reopening a closed pane and the pane map are removed. Folding a pane into a notch at the window's edge stays, as in 0.2.15-Pre-Alpha (CHG-0953): see [Folding and notches](#folding-and-notches).
- Each Outpost, and the Borderlands, remembers on this device what was open in it. Folded columns are part of it; an expanded one is not ([Folding and notches](#folding-and-notches)).
- An Outpost can be pinned and reordered by dragging, and pinned Outposts come first in the list. Quests are not pinned. A quest can be moved from one Outpost to another, as it could in 0.2.15-Pre-Alpha.
- The Outpost's channel (and the Borderlands') is the main conversation: opening or switching quests and errands does not take it away. A wide window opens on an Outpost's conversation, the one last shown, and on the Borderlands at a first start (CHG-0954).
- A quest panel lists the Outpost's quests by status and opens one in place, with a back arrow at its top to return to the list, and a close button.
- An errand panel does the same for the open quest's errands: switching errands never replaces the quest's conversation. Its lists show and hide statuses as the Status view does.
- One button in a fixed place opens and closes the errand panel, and carries a dot when an errand needs the owner.
- Choosing a quest shows its conversation; the errand panel stays open or closed as the owner last left it, the same for all quests.
- The three stand side by side as columns: the channel, the quest panel and the errand panel. The quest panel has its own show and hide button on the channel.
- The quest's Errands tab is removed on desktop and web. The channel keeps its Quests tab on every width, beside the sidebar's tree (CHG-1074, 2026-12-25; it was removed there before).
- A panel's list has a search field with a filter button, and groups headed by status and count that fold; a row shows the title, one line of latest news and the age, without a status dot.
- An open quest or errand shows, at the top of its panel, a back arrow and its title, a button that marks it Fulfilled and a menu; the panel can be folded, expanded to fill the room of the columns, as in 0.2.15-Pre-Alpha, and closed ([Folding and notches](#folding-and-notches)).
- There is no separate Context tab: an open quest keeps its own tabs, and its lore is reached from the Quest tab as today. **Schedule as a Ritual** stays in a quest's details (CHG-0954).
- On desktop and web no button makes an errand: the owner asks. A quest opens errands, and a channel or a quest proposes Rituals, which the owner still approves. A channel opens quests when asked, and the owner can still add a quest by hand, with a New quest button at the head of the quest list and in Quick open, and a Ritual with a New Ritual button at the head of the Rituals list. When an approval, question, budget hold or failure arises in a quest or errand, it shows word for word in the Outpost conversation and in the quest, with the same buttons in both, "Always allow" saying how far it reaches, and one answer settles both. The card is drawn by Outlore from the request itself, with the exact command apart from the quest's description, and no message text can make one; when the quest stops or Outlore restarts it stays, marked Withdrawn. A quest sends one message for each thing the owner asked, once everything running for it has finished (a message that only says it is waiting stays in the quest, unless the errand it waited for ends with no result, and it is then sent as it stands; stopping the quest itself, or an errand of an archived quest ending, sends nothing, CHG-1059); it reaches the Outpost conversation by itself, in full, at the bottom, as a normal message from the AI with a small header naming the quest (the mirror of the line under the message that opened it); the owner can switch this off for a quest. It always answers the message that opened the quest, and when the owner follows up inside the quest, the message sent back to the Outpost says which message it answers. It wakes the Outpost's Companion, which reads it as the quest's words and not as its own, and replies only when something is left to do (CHG-1038; before that it waited for the owner to write there). A turn in which the owner wrote nothing opens no quest without asking. A quest that owes the Outpost an answer and fails, with no backup left, tells the Companion so. The owner need not open the quest. Off-topic suggestions and paused exchanges between agents show in the Outpost conversation and in the Inbox as well (CHG-0954).
- **Reply** on a message of a channel stays as the way to start a quest by hand; it shows on hover, in this version, and always on touch screens and on keyboard focus. A message in a quest has no Reply: **Comment** is the way to point the quest at it.
- On desktop and web an errand is read-only: the owner follows it there. An errand has no message box, and Stop stays; its questions go to its quest, and only what the owner alone can answer (an approval, a budget increase, a failure with no backup) is shown to them, in the quest and in the channel. Errands are expected to do their work without needing the owner. An aside keeps its message box. An errand's question reaches the owner when its quest cannot take it: the quest failed, was stopped, fulfilled or archived, or the exchange between the two is paused (CHG-0954).
- Whatever is running for a quest can be seen, if wanted: its errands, and work with no errand, such as a background command, shows that it is running and can be opened read-only. It shows as reply lines under the message, with background commands grouped in one line such as "3 automatic replies", and the quest does not read as resting while anything runs. Stopping a thread, or halting it in any other way, ends its background commands too, and the quest says the work was abandoned (CHG-0995).
- When a message in a channel clearly belongs to one existing quest, the channel forwards it there at once, without asking and with no undo (the owner trusts the agent's choice, 2026-12-04): the quest takes it as the owner's own message, marked as forwarded from that channel; when several quests fit, it asks which. It forwards only to quests of the same channel that are not ended (Fulfilled, archived, a Ritual or being deleted), and asks which when up to three fit (CHG-0954).

### Widths

Widths are approximate; a column is at least 380 px wide. The desktop and web rules of this document apply from 820 px, and at the size the window opens at the gaps between Islands tighten so that three columns fit (CHG-0954). A column that gives way for lack of room becomes a notch ([Folding and notches](#folding-and-notches)).

| Window | Sidebar | Columns |
| --- | --- | --- |
| From 1400 px | Docked | Channel, quest and errand |
| 1170 to 1400 px, which holds the size the desktop window opens at | Tucked away, shown on request | Channel, quest and errand |
| 820 to 1170 px | Tucked away | Channel and the panel opened last; an open errand stands in the quest panel's place, with the quest's notch as the way back |
| Below 820 px | Today's narrow view | One at a time, unchanged |

### What belongs to a Realm

- **Lore** gains a Realm scope between an Outpost and global: lore of a Realm is read by every quest in its Outposts and Borderlands and by no other Realm. The Lore scope earlier called a realm's is now the Outpost's.
- **Connectors** stay installed and connected once for the host, and are enabled for a Realm, with the Outpost and quest levels below it.
- A Realm has a default Companion and Companion presets, which its Outposts and quests use unless they choose their own.
- **Rituals** stay in their Outpost, and the Realm lists the Rituals of all its Outposts. A Ritual made with no origin quest and no Outpost belongs to the Realm in view, and its form offers only that Realm's Outposts.
- Per-Realm budgets are not part of this work.

### Phone

- The phone's screens are its four tabs, Inbox, Outposts, Quests and More ([the phone's tabs](../conversation-panes/specifications.md#the-phones-tabs), CHG-1070). It shows the same Crests and themes. Its channel shows the request cards and quests' answers, and its errands' questions go to their quest, with no other change (CHG-0954) but the Crests' dot (CHG-0990).
- The Outposts tab heads with the current Realm's row, which opens a sheet of Realms with their Crests and **Add a Realm**. A Realm that needs the owner carries the dot on its Crest in that sheet, and the row says when another Realm does; the current Realm's needs show as the Inbox tab's count (CHG-0990, revised by CHG-1070). The Icons or Dots setting does not apply on a narrow window. The top bar carries no Crest. Hosts are managed in the Workshop.
- The single-pane flow stays: one pane at a time.

### Outposts

- An Outpost is today's realm: a grouping of quests with shared lore, tied to a folder or repository or to none. Everything agreed for realms in [mission-tracking](../mission-tracking/specifications.md) (creating, renaming, archiving and restoring, the realm channel) holds for Outposts, inside a Realm.
- What the app and the agents' tools called a realm becomes Outpost in every place the owner sees (names, labels, messages, mentions). Old messages that mention an Outpost keep their link.

## Acceptance

Agent-checkable:

1. After the migration, one Realm named Iskios holds every former realm as an Outpost and every quest that had none, and no quest, lore entry, permission or connector choice is lost or moved.
2. Switching between two Realms of one host changes the sidebar, theme and Look with no reload, no reconnect and no lost draft, in the desktop, web and phone apps.
3. Switching to a Realm of an unreachable host opens no other host's content and offers a retry.
4. Pressing an Outpost restores what was open in it on this device, including after the app is restarted.
5. At most three panes are open: channel, quest and errand; no control splits a pane or pins a quest; switching quests keeps the channel, and switching errands keeps the quest's conversation. Each column folds, comes back from its notch, gives way for width and expands as under [Folding and notches](#folding-and-notches), at least one column is always shown, and what is folded in an Outpost is still folded after a restart.
6. In the Outposts view each Outpost's arrow, folded at first, unfolds its quests and errands; the Status view groups the Realm's quests and errands by status, hides exactly the statuses the owner hid, and draws no status dot.
7. No `realm` identifier survives for what is now an Outpost (a search for the former names in the contracts, the service and the app), and old `#realm:` mentions still open their Outpost.
8. A Realm's lore is read only by quests in that Realm; a connector enabled for one Realm is not usable in another; a Realm's default Companion applies to a new quest of its Outposts; deleting a non-empty Realm warns with exact counts and a Realm with nothing in it is deleted without a warning, and the last Realm cannot be deleted.
9. Archiving a Realm with its content, restoring it whole from the Archive, and the second explicit step that erases it for good, behave as above, and the last Realm cannot be deleted.
10. A pinned Outpost is first on every device of the Realm; a chosen theme and Crest show at once.
11. Quick open lists the current Realm's matches before the other Realms' of the host and never searches another host.
12. Every ready-made theme in each Look reaches 4.5:1 for each pair of a text color and its surface and 3:1 for each icon or control border.
13. With a second paired host holding a Realm that needs the owner, that Realm's Crest carries the dot while the first host is selected, and nothing else of that host is shown.
14. At each width of the [width table](#widths) the sidebar and columns it names are shown, and no column is narrower than 380 px.

Human acceptance (the owner's, on a real window and a real phone): the sidebar and its two views, the Crest gallery, telling the themes apart, the three panes at 1440 px and on a wide screen, and the phone.

## Requirements

- [A Realm stays on its host](../../requirements.md).
- [Same features in every app](../../requirements.md): the Crests and the themes exist in the desktop, web and phone apps; the panes degrade to one on a narrow window.
- [Local data](../../requirements.md): the Realm's content stays on its host; the device keeps only the Realm cards and what was open.
- [No compatibility promise before the stable release](../../requirements.md), and [breaking changes are listed in the release notes](../../requirements.md): the release notes of 0.3.0-Experimental name the rename of realms to Outposts and the new Realm, and those of 0.4.0-Experimental what this revision removes (splits, Pins of quests, Custom themes and drawn Crests) and what changed since 0.2.15-Pre-Alpha.

## Dependencies

[mission-tracking](../mission-tracking/specifications.md) (quests, Outposts, the sidebar), [conversation-panes](../conversation-panes/specifications.md) (panes, notches, Islands), [device-pairing](../device-pairing/specifications.md) (hosts), [scoped-intel](../scoped-intel/specifications.md) (the new Realm scope), [rituals](../rituals/specifications.md), [connectors](../connectors/specifications.md) (enabled per Realm), [companion-presets](../companion-presets/specifications.md) (a default per Realm) and [budget-control](../budget-control/specifications.md).

## Exclusions

- Moving a Realm to another host, and moving an Outpost or a quest between Realms.
- A Chronicle, Inbox or Needs you list across hosts: another host's Realm shows only the dot on its Crest.
- Several themes per Realm, and per-Realm budgets.
- Free splits and saved layouts (removed, 2026-12-03).
- Custom themes and a Crest builder, for now.
- Themes that differ in style and not only in color (such as a sketchboard look): wanted later ([backlog](../../backlog.md)). Outlore's own typeface (CHG-1065) is a first, narrow difference.
- The design of this revision is in the [blueprint](blueprint.md) and its [tasks](tasks/); tasks 01, 02, 03, 14 and 15 are approved (CHG-0954), and so are the rest of batch 1, tasks 04 to 13, 16 and 60 to 63 (CHG-0957); the other tasks of batches 2 to 5 were approved and built (CHG-0977, CHG-0979, CHG-0981, CHG-0986), and task 59 closes the revision (CHG-1019).

## Folding and notches

Part of the agreed behavior (CHG-0953, spelled out in CHG-0955); it stands at the end of this document so that the line numbers the tasks cite stay in place.
Window management is that of the [panes](../conversation-panes/specifications.md#panes) of 0.2.15-Pre-Alpha, applied to the three columns, on the desktop and web from 820 px.
Two points follow the owner's agreement and not 0.2.15-Pre-Alpha: folds are remembered per Outpost and survive a restart, where 0.2.15 kept them in memory only, as the agreed rule that an Outpost reopens as left, also after a restart, says; and the channel never gives way to the window, following the width table, where 0.2.15 folded the channel first. Escape is new, since 0.2.15-Pre-Alpha has no Escape handling for panes: the owner agreed that it ends Expand and does nothing else in the columns (CHG-0957).

A column is **shown**, **folded** by the owner, **given way** because the window has no room for it, or **closed** with its panel's close or hide button.
A **notch** is a small button on the edge of a shown column.

### Fold and notches

- While two or more columns are shown, the head of each (the channel, the quest panel and the errand panel, on a list or an open conversation) has **Expand** and **Fold** buttons. A folded column takes no room: the shown ones share it.
- A folded or given-way column with a shown column after it is a notch on that column's left edge, with its icon, a state dot, and its name on hover and keyboard focus. Pressing it brings the column back.
- The last shown column carries notches on its right edge for what hangs from it. The channel has **New quest** and **Quests**, both kept (CHG-0957); a quest panel with an open quest or Ritual has **Errands**, and no New errand notch, since no button makes an errand. A quest panel on its list and the errand panel have none.
- **Quests** brings the quest panel back as it was left, on the open quest or on its list (the owner, 2026-12-16), and **Errands** opens the errand panel on its list, whether the panel was folded, closed or had given way. Their dot shows the most urgent active quest of the Outpost, or errand of the quest. **New quest** starts a quest and opens it.
- A folded column with nothing shown after it has no notch of its own: it comes back through the list notch beside it, or through its panel's button, which brings it back as it was left (CHG-0957).
- The errand panel is always the last column, so folding it does what closing it does: it stays out, for every quest, until the owner brings it back. It keeps both its Fold and its close button (CHG-0957).
- Folding the quest panel leaves the errand panel beside the channel. Closing the quest panel takes the errand panel away with it until the quest panel is back.
- At least one column is always shown: when closing or folding would leave none, the rightmost folded column that is still on comes back. A column shown alone has no Fold, and closing the quest panel brings a folded channel back.

### With the panel buttons and with opening

- The channel's quest-panel button and the errand panel's button read **Hide** while their column is shown, and close it; otherwise they read **Show** and bring it back as it was left, whether it was folded, closed or had given way. The exception is the channel's button while the channel is the last column shown and the quest column is away: the **Quests** notch on its right edge stands for it with the same crossed swords, so the head shows no second button (the owner, 2026-12-15).
- Opening a quest, from anywhere, brings the quest panel back unfolded. Opening an errand brings the errand panel back, and the quest panel with it when that was closed; a folded quest panel stays folded.
- Anything that points at the channel — an Inbox or Chronicle row, a quest's answer, a forwarded link to a channel message or conversation — brings the channel back unfolded, as going to a channel did in 0.2.15-Pre-Alpha. Pressing an Outpost itself reopens it as left, without unfolding a channel that was left folded while something else shows.
- Opening or switching quests and errands never folds or unfolds the channel.

### Narrow windows

- From 1170 px three columns fit. From 820 to 1170 px two do: the channel and the panel opened or brought back last, and the other gives way. With the errand panel shown, the quest's notch on its left edge leads back; with the quest panel shown, its **Errands** notch and the errand panel's button lead back.
- A channel the owner folded leaves its place, so the quest and errand panels then stand side by side at any width from 820 px.
- A column that gave way comes back by itself when the window widens. Below 820 px, and on the phone, nothing folds.

### Expand and widths

- **Expand** gives one column all the room of the columns; the sidebar stays as it is. The expanded column has no Expand or Fold: **Shrink** stands in their place at its head and ends the Expand, and its close button stays; of the other columns, the ones before it become its left notches and the ones after it have none — an expanded channel offers only **New quest** and **Quests**, by the last-shown rules above (CHG-0957).
- **Shrink**, a notch or a panel's Show button, opening a quest or an errand, or switching Outpost ends it; so does Escape (CHG-0957). Folds are as they were, and Expand is not remembered.
- Columns are resized by dragging the edge between them. **Equal widths**, shown while two or more columns are, forgets the dragged widths and leaves folds as they are.

### What is remembered, and the keyboard

- Each Outpost, and the Borderlands, remembers on this device whether its channel and its quest panel are folded, whether the quest panel is closed, and which of the two panels was brought back last, also after a restart. Whether the errand panel is out is one choice for the device. Another quest opens unfolded; the channel stays as it was left.
- Every notch and button is reached with Tab, a column's left notches before its content and its right notches after. After a fold or a close, focus moves to what brings the column back; after Shrink or Escape ends an Expand, to the Expand button of the column that was expanded.
- Escape ends Expand and does nothing else in the columns: it does not go back from an open quest or errand to its list, which its back arrow does (CHG-0957). It never takes an Escape that an input, a menu, the terminal or an earlier handler already used.
