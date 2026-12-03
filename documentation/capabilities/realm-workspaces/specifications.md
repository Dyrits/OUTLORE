# Realm workspaces

Status: agreed 2026-12-01 (CHG-0863 to CHG-0868); host service, reactive theme, Crest, Realm sidebar, Quick open, and Arrangement modules are built and unit-tested across five batches (CHG-0870 to CHG-0889), `RealmSidebar` (docked, overlay and Islands), the Crest pill on the desktop and wide web, per-Realm lists and per-(host, Realm) locations are wired into the app (CHG-0890), as is Realm management (creating a Realm, its settings in the Workshop, deleting, restoring and erasing, and lore at the Realm scope, CHG-0893), and the sidebar carries the agreed options-3 look with Quick open mounted on the desktop and wide web (CHG-0891: one usage ring in the header, the floating dock, and the `SearchErrands` errand search), and the split panes, the saved Arrangements and the Pins' pane map are wired on the desktop and wide web (CHG-0892), and the phone layout carries the capability into the narrow shell (CHG-0894: the Realm's side menu with the Crest pill and the Workshop button, the current Realm's Crest in the top bar, the full-screen Quick open sheet, one pane at a time with a sheet listing an Arrangement's panes, and the Android Look following the system), while live desktop and Android checks remain.
It ships in 0.3.0-Experimental; the changelog's breaking-changes entry (CHG-0907) lists what differs from the earlier releases.
Open items and proposals are in the [draft](draft.md); the design is in [0030](../../architecture-decision-record/0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md) and [0031](../../architecture-decision-record/0031-the-theme-is-reactive-so-a-realm-switch-recolors-the-app-at-once.md).
Technical design: [blueprint](blueprint.md).
This capability replaces in part [mission-tracking](../mission-tracking/specifications.md) and [conversation-panes](../conversation-panes/specifications.md).

## Problem and outcome

The sidebar nests realm, quest and errand, a host menu sits above everything, four global themes give no sense of place, and the panes follow a fixed chain of at most three.
The owner wants a browser-like workspace switcher: a **Realm** (such as Personal or Pro) is a top-level workspace on one host with its own Crest, theme and Look, holding **Outposts** (today's realms), and the panes can be split freely.
Success is that switching Realm changes host, colors and content in one press, that what needs the owner is the first thing the sidebar shows, and that a quest comes back as it was left.

## Agreed behavior

Terms are in the [glossary](../../glossary.md): Realm, Outpost, Crest, Arrangement, Pin, Borderlands.

### Realms

- The hierarchy is Realm, Outpost, quest, errand.
- A Realm has a name, a Crest, a theme and a Look, and lives on one host: the host it was created on. It never moves to another host.
- When the owner creates a Realm, they choose its host (this computer, or a paired host) and may add a host from there. The host menu at the top of the sidebar no longer exists; hosts are listed and managed in the Workshop.
- The first start after the update creates one Realm named **Iskios** on the host, holding every existing Outpost and every quest of no Outpost. Nothing else changes for the owner's data.
- Each Realm has its own Borderlands: the quests of the Realm that belong to no Outpost.
- A Realm's name is unique on its host. The Realm's Chronicle shows only that Realm's updates and reminders; the attention of other hosts' Realms is not shown.
- The owner manages a Realm in the Workshop's Realms section: its name, Crest, theme and Look, its place among the Crests, its default Companion, its presets (for each tier Chronicler picks from, the Workshop's Companion or the Realm's own), its connectors and the Rituals of its Outposts (CHG-0893).
- A Reply in the Chronicler's conversation with no Outpost chosen starts its quest in the Borderlands of the Realm the owner replies from (CHG-0893).
- The owner can rename and reorder a Realm, and delete it. A host always keeps at least one Realm, so the last one cannot be deleted. Deleting a Realm that holds anything first shows a warning with the counts of its Outposts, quests and lore entries, Rituals and archived content included, and asks to confirm; the delete carries those counts, so a Realm that gained content since the warning is left alone and the warning is shown again; an empty Realm is deleted at once. Deleting a Realm that holds content archives it with its Outposts and quests, so it can be restored whole from the Archive; erasing it for good is a second, explicit step there.
- The host's Chronicler conversations, the global one and the Borderlands', belong to the host and not to a Realm: when the Realm they are filed under is deleted or archived they move to another active Realm, they never count as its content, and erasing a Realm never removes them. An Outpost's Chronicler channel goes with its Outpost.
- While something in an archived Realm is being erased, restoring that Realm and erasing it a second time are refused.
- Erasing applies to the archive the owner is looking at: it is refused when the Realm has been restored since, even if it was archived again.

### Switching Realm

- The Crests of every known host's Realms are in a row at the bottom of the sidebar, in a floating pill with the Workshop button (profile and settings) beside them. Search is the field at the top of the sidebar; it opens Quick open.
- Choosing a Crest of the connected host changes the sidebar content, the theme and the Look at once, with no reload and without losing what is open in the other Realms.
- Choosing a Crest of another host switches to that host as the host menu does today: open work is closed, the host's link opens, and each quest opens as its Arrangement was left.
- A Crest whose host is unreachable is dimmed with a mark. Opening it says the host is unreachable and offers a retry. The app never shows another host's content in its place ([requirements](../../requirements.md): A Realm stays on its host).
- The Crests of hosts that are not connected come from the Realm cards the device last saw; a Realm created on a host the device has never reached does not appear.
- The pill shows the Realms as **Icons** (each Realm's Crest) or as **Dots** (one small dot per Realm, the current one filled), a setting of the device in Look and feel with Icons by default; hovering a dot names its Realm, and an unreachable Realm's dot is dimmed like its Crest.

### Crest and theme

- A Realm's Crest is a shield colored from the Realm's hue and carrying an emblem; the owner chooses the emblem and the hue and may shuffle them.
- A Realm has its own theme and its own Look (light, dark, or following the system).
  The theme editor offers two clean modes: **Classic** (pick one of seven clean, open-source MIT/Apache-2.0 or built-in themes with official Light and Dark variants, **One**, **Iskios**, **Black & white**, **Catppuccin** Latte/Mocha, **Rosé Pine** Dawn/Main, **Flexoki** Light/Dark, or **Tokyo Night** Day/Night, with no tweaking needed; any former Slate choice maps to One) and **Custom** (Crest Browser's level of customization, starting from a base palette with hue, optional 2-to-3 stop gradient, intensity, texture, and contrast, kept clean and elegant).
- State colors (running, waiting, failed) never take the tint.
- The Islands and Flat layouts and their settings stay a setting of the device, not of the Realm.
- Editing a Realm's theme shows at once.
- Every Classic and Custom theme stays readable across its whole surface (including every stop of a gradient) whatever the customization and Look: text on its surface reaches a contrast ratio of at least 4.5:1, and icons, borders of controls and large text at least 3:1. The colors are computed to meet these ratios, so the editor cannot make a theme that fails them, and the state colors are never tinted.

### The sidebar of a Realm

From top to bottom:

1. The Realm's name, its host, the Chronicle's attention count and the usage ring.
2. The search field, which opens Quick open (⌘K).
3. **Needs you**: every quest and errand thread in `Attention` (a question, an approval, or a hold; settled 2026-12-01), each with its Outpost and how long it has waited (oldest open question's `asked_at`, else the thread's newest message, else quest `last_activity_at`).
4. **Running**: the quests and errands running now, each with its Outpost, its errand count, and how long it has run (latest running turn's `started_at`, else quest `last_activity_at`).
5. **Pinned Arrangements**: one row per Pin, with a small map of the quest's panes and the worst state among them.
6. **Outposts**: one line of Outposts, pinned ones first, then the most recently active, four at most, then a "+N" that opens a searchable list. Pressing an Outpost opens a flyout over the panes with its quests (with their errand counts, its Rituals left to the Rituals flyout), a way to start a quest in it, and a way to open its channel. The Rituals flyout shows the eight most recent Rituals of the Realm and, when there are more, a "See all N Rituals" button that opens the Workshop, whose Realms section lists them all.
7. The floating pill of Crests and the Workshop button.

- The sidebar shows no list of quests at rest and shows no errands: errands are panes, counts, and rows of Needs you and Running while they wait or run.
- Pins are small: one row, never a grid of large tiles.

### Quick open

- **Quick open** is a window centered over the panes, like a browser's new tab, opened by the search field, by ⌘K, and by ⌘T for a new pane.
- Its field searches the quests, errands and Outposts of the current Realm by name; with an empty field it lists the recently opened quests, then the actions.
- Each row shows the item's Outpost and state; Enter opens a quest as its Arrangement was left, or switches to it when it is already open; ⌘Enter opens an errand in a new split of the open quest's panes and opens a quest as Enter does, since each quest has its own panes.
- Quests of the host's other Realms come after the current Realm's, each with its Realm's Crest, and opening one switches Realm.
- The Realms of other hosts are listed by name only, from their cards, and opening one switches host; their quests are not searched, since one host link is open at a time.
- The actions are New quest, New quest in an Outpost (which turns the list into the Realm's Outpost chooser), Open the Chronicle, Open the Archive, Open Lore and Open the Workshop, each with its shortcut; Reopen the last closed pane (⇧⌘T) joins them while the open quest has a closed pane to bring back.
- On the phone, Quick open is a full-screen sheet opened by the search button of the side menu.

### Arrangements and Pins

- Each quest remembers its **Arrangement** on each device (which of its panes are open and how they are split) and opens as it was left, including after the app is restarted.
- An Outpost can be pinned too, and pinned Outposts come first on the Outposts line.
- **Pin** adds a shortcut to a quest's Arrangement in the sidebar. A quest with a single pane shows as a plain row. Unpin removes only the shortcut.
- An Arrangement belongs to one quest and its errands. Archiving a quest hides its Pin and restoring the quest brings it back.
- When a quest is reopened and one of its panes shows an errand that has since been archived or deleted, that pane is dropped and the others keep their shape.
- Closing a quest's last pane forgets its Arrangement on that device: the quest opens with its first pane again, and is not among the device's recent quests until it is next opened.
- Arrangements are kept on the device and not shared between devices. A Pin is kept on the host, so it appears on every device of the Realm; where a device has no Arrangement for the quest, the Pin shows as a plain row.
- A Pin whose Arrangement holds two panes or more shows a small map of them and the most urgent state among them; the Outpost's channel is not one of the quest's panes.
- The Outpost's channel stands beside a quest's panes: folding or closing it takes it out of the splits, so it uses no column, and its notch on the first pane's edge brings it back to the left of every row.
- A channel on screen stays open when a quest is opened, while a column is free for it.
- Every pane's menu closes it, and a quest's or errand's menu also splits it right or down, pins or unpins the quest, and reopens the quest's last closed pane.
- A pane among others also moves from its menu, without a pointer: **Move left**, **Move right**, **Move up** and **Move down**, each offered where it fits, put it on that edge of the nearest pane on that side, or with none there, on that edge of a pane across the other way, which stacks or unstacks the two (CHG-0913).
- A dragged pane that the open quest does not have, as from another window, is refused with a notice (CHG-0913).
- A channel or quest pane that ends a row carries the controls that start and list its quests or errands at its right edge (CHG-0913).
- A split from the menu opens the new-errand pane, which is never saved; the errand it starts or the one picked there takes its place.
- **Reopen the last closed pane** brings back, newest first, up to ten panes each quest closed or replaced since the app started.

### What belongs to a Realm

- **Lore** gains a Realm scope between an Outpost and global: lore of a Realm is read by every quest in its Outposts and Borderlands and by no other Realm. The Lore scope earlier called a realm's is now the Outpost's.
- **Connectors** stay installed and connected once for the host, and are enabled for a Realm, with the Outpost and quest levels below it.
- A Realm has a default Companion and Companion presets, which its Outposts and quests use unless they choose their own.
- **Rituals** stay in their Outpost, and the Realm lists the Rituals of all its Outposts. A Ritual made with no origin quest and no Outpost belongs to the Realm in view, and its form offers only that Realm's Outposts.
- Per-Realm budgets are not part of this work.

### Phone

- The phone's bar keeps its tabs, with Realms renamed **Outposts** and the Chronicle's icon unchanged.
- The Crests are in the side menu, in the same bottom row as on the desktop and with the same Icons or Dots setting, and the header shows the current Realm's Crest. Hosts are managed in the Workshop and no longer listed in the side menu.
- The single-pane flow stays: one pane at a time, and an Arrangement with several panes opens as a sheet listing its panes.

### Splits

- The panes of a quest can be split into at most 4 columns and 2 rows (8 panes), in any shape.
- A Reply still opens its conversation to the right of its source. The owner splits a pane from its menu (Split down, Split right) or by dragging a conversation to a pane's edge, and resizes the splits by their edges.
- Where no column is free right of its source, a conversation opens in a free slot, and with all slots taken it replaces the least recently used pane, which the window says (owner default, 2026-12-02).
- Dragging is offered on the desktop and web: a pane's grip moves it to another pane's edge, and so does a conversation picked up from a row of a list (the channel's quest and errand lists, an Outpost or Borderlands flyout) or from a reply line in a conversation (CHG-0906). A conversation that is a pane already moves; a new one opens at the edge, or by the rule above when the edge has no room, and one of another quest than the open one is refused with a notice, since each quest keeps its own panes. Phones and other native builds split from the pane menu.
- A row keeps only the columns that fit at the minimum pane width (380 px); the least recently used panes fold to the notches at the edge, and one press brings a folded pane back.
- On a phone or a narrow window one pane shows at a time ([Phone](#phone)), as the [requirement](../../requirements.md) of the same features in every app asks.

### Outposts

- An Outpost is today's realm: a grouping of quests with shared lore, tied to a folder or repository or to none. Everything agreed for realms in [mission-tracking](../mission-tracking/specifications.md) (creating, renaming, archiving and restoring, the realm channel) holds for Outposts, inside a Realm.
- What the app and the agents' tools called a realm becomes Outpost in every place the owner sees (names, labels, messages, mentions). Old messages that mention an Outpost keep their link.

## Acceptance

Agent-checkable:

1. After the migration, one Realm named Iskios holds every former realm as an Outpost and every quest that had none, and no quest, lore entry, permission or connector choice is lost or moved.
2. Switching between two Realms of one host changes the sidebar, theme and Look with no reload, no reconnect and no lost draft, in the desktop, web and phone apps.
3. Switching to a Realm of an unreachable host opens no other host's content and offers a retry.
4. A quest's Arrangement is restored after the app restarts, and unpinning removes the Pin and keeps the Arrangement.
5. A split tree never exceeds 4 columns and 2 rows, no pane is narrower than 380 px, and folding follows the least recently used order.
6. Needs you and Running list exactly the quests and errands in those states in the Realm, and no errand appears elsewhere in the sidebar.
7. No `realm` identifier survives for what is now an Outpost (a search for the former names in the contracts, the service and the app), and old `#realm:` mentions still open their Outpost.
8. A Realm's lore is read only by quests in that Realm; a connector enabled for one Realm is not usable in another; a Realm's default Companion applies to a new quest of its Outposts; deleting a non-empty Realm warns with exact counts and a Realm with nothing in it is deleted without a warning, and the last Realm cannot be deleted.
9. Archiving a Realm with its content, restoring it whole from the Archive, and the second explicit step that erases it for good, behave as above, and the last Realm cannot be deleted.
10. A Pin follows its Realm to a device with no Arrangement for the quest and shows there as a plain row; editing a Realm's theme shows at once.
11. Quick open lists the current Realm's matches before the other Realms' of the host, never searches another host, and Enter on an open quest focuses its pane instead of opening a second one.
12. For every Classic theme and every Custom theme across its full control ranges and Looks (including every stop of any gradient), each pair of a text color and its surface reaches 4.5:1 and each icon or control border 3:1.

Human acceptance (the owner's, on a real window and a real phone): the look and feel of the Crest row, the recoloring, the flyout and the splits at 1440 px and on a wide screen, and the phone's single-pane flow.

## Requirements

- [A Realm stays on its host](../../requirements.md).
- [Same features in every app](../../requirements.md): the Crests, the theme, the sidebar and the Arrangements exist in the desktop, web and phone apps, the splits degrading to one pane on a narrow window.
- [Local data](../../requirements.md): the Realm's content stays on its host; the device keeps only the Realm cards and the Arrangements.
- [No compatibility promise before the stable release](../../requirements.md), and [breaking changes are listed in the release notes](../../requirements.md): the release notes of 0.3.0-Experimental name the rename of realms to Outposts and the new Realm.

## Dependencies

[mission-tracking](../mission-tracking/specifications.md) (quests, Outposts, the sidebar), [conversation-panes](../conversation-panes/specifications.md) (panes, notches, Islands), [device-pairing](../device-pairing/specifications.md) (hosts), [scoped-intel](../scoped-intel/specifications.md) (the new Realm scope), [rituals](../rituals/specifications.md), [connectors](../connectors/specifications.md) (enabled per Realm), [companion-presets](../companion-presets/specifications.md) (a default per Realm) and [budget-control](../budget-control/specifications.md).

## Exclusions

- Moving a Realm to another host, and moving an Outpost or a quest between Realms.
- A Chronicle or Needs you list across hosts (it would need several live host links).
- Several themes per Realm, and per-Realm budgets.
- Tabs of conversations inside a pane (the owner chose splits over tabs, 2026-12-01).
- Production code: the [blueprint](blueprint.md) designs it, and the batches of CHG-0870 to CHG-0906 built it.
