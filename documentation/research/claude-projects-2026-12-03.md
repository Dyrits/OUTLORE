# Claude Projects and Outlore's window management

Researched 2026-12-03 for the owner's remark that window management was better in 0.2.15-Pre-Alpha than in 0.3.0-Experimental, that split layouts will not be kept, and that Outlore should be "more like Claude Projects, since they did the same as Outlore".

Outlore sources: tag `0.2.15-Pre-Alpha` (`d2b7393c`) and `469105e4` (0.3.0-Experimental line), read from code and specifications.
Neither version was run; the behavior below is what the code and specifications say.
All web pages were accessed 2026-12-03.
No other product's code was copied.

## 1. What Claude Projects is

### Which product

Most likely the redesigned **Projects** that Anthropic launched on 2026-09-17: "one coordinating conversation with Claude plus the threads it starts to do the work" ([docs](https://code.claude.com/docs/en/claude-projects), [announcement](https://claude.com/blog/projects-redesigned)).
It is in public beta in chat, Cowork and Claude Code ([help center](https://support.claude.com/en/articles/9517075-what-are-projects)).
Confidence: high. It is the only Anthropic "Projects" with a coordinator and threads, which matches "they did the same as Outlore".
The older "classic projects" only group chats and files and have no threads ([docs](https://code.claude.com/docs/en/claude-projects#classic-projects)).

| Claude Projects | Closest in Outlore |
| --- | --- |
| Project | Quest |
| Project conversation (the coordinator) | The quest's conversation |
| Thread | Errand |
| Overview pane | Pre-Alpha's third pane plus the Errands tab |

### Navigation and windows

From the [docs](https://code.claude.com/docs/en/claude-projects) unless another source is named.

- **Left sidebar:** a **Projects** item (sometimes under **More**). It leads to a list of projects with **New project**. A created project also appears in the sidebar, with a menu holding Settings, Notifications, Archive and Delete.
- **Clicking a project:** its conversation opens, with a message box at the bottom.
- **Beside the conversation:** one panel, **Overview**. It is open the first time, can be closed, and is reopened by a side panel button at the top right. While closed, that button shows a dot when a thread is waiting for you.
- **Overview, Threads tab:** threads grouped by state: **Ready for review**, **Waiting on you**, **Working**, **Landing** (pull request about to merge), **Idle**, **Resolved**.
- **Overview, other tabs:** **Context** (files added and produced); **Scheduled tasks** is added from a **+** after the tabs.
- **Resolved:** a thread is resolved by you from its menu, by Claude after the last step, or automatically after a week without activity. It can be reopened.
- **Threads in the conversation:** each new thread shows up in the conversation.
- **Clicking a thread** (in the conversation or in the Threads tab): it opens **in the Overview pane**. There you read it, write to it in its own message box, answer its permission prompt, or press **Stop**.
- **Permissions:** the prompt lives inside the thread; answering in the project conversation does not unblock it.
- **Notifications (desktop app):** when the coordinator posts, a thread fails, or a thread needs input; none while you are looking at the project.
- **Recent threads (secondary source):** since 2026-11-13 the threads panel reportedly has a top row of recently opened, updated or pinned threads. [enjoy.dev](https://enjoy.dev/blog/claude-code-projects/) quotes the [ClaudeDevs post](https://x.com/ClaudeDevs/status/2121375309287301360); the post itself was not opened.
- **Phone:** projects work in the iOS and Android apps, and threads can be checked and steered there ([docs](https://code.claude.com/docs/en/claude-projects), [mobile](https://code.claude.com/docs/en/mobile)).

So the documented shape is: sidebar, conversation, and **one** right panel whose content is either the thread list or one thread.
Nothing documents several threads side by side inside a project.

Do not confuse it with ordinary Claude Code **sessions** in the desktop app, outside projects, which do have draggable, resizable panes and a two-session split view ([desktop docs](https://code.claude.com/docs/en/desktop)).

### Not verified

- How you get back from an open thread to the thread list (button, label, Escape).
- Whether the conversation stays put and keeps its width when a thread opens; whether the panel can be resized or widened.
- Whether threads are listed under their project in the left sidebar.
- Whether reopening a project restores the thread you had open.
- Whether diff, terminal or file panes can be added to a project view.
- The phone layout: what is full screen, how the thread list is reached, how Back works.

### Pictures found

No screenshot of the project window was found in Anthropic's pages or in the reviews read.

- [Docs diagram](https://mintcdn.com/claude-code/e8CLbxM17eD7cAiv/images/claude-projects-overview.svg): conversation, threads, Overview. A diagram, not the screen (not opened; the docs describe it).
- [Announcement picture](https://assets.claude.com/e51d818a287f89b01a7a308b5f01c3779ef7791c.png) (viewed): a "Start new threads" card in the conversation, one **Start** per suggestion and **Start 3 threads**.
- [Announcement animation](https://assets.claude.com/5648108ea67905e6ce7975fd9a60ded1a45b1b9d.gif) (viewed): an illustration of one conversation with thread cards appearing on its right, each with a state and a one-line activity. Not the real interface.
- [A Japanese hands-on article](https://note.com/masa_wunder/n/n1c1e7b06a4bf) confirms the thread list in use; the four of its pictures viewed are drawings and tables.

## 2. Outlore's pane behavior

### 0.2.15-Pre-Alpha

Sources: the conversation-panes specification at the tag (`git show 0.2.15-Pre-Alpha:documentation/capabilities/conversation-panes/specifications.md`) and, at the same tag, `apps/app/src/shell/{paneChain,paneIds,paneSession,usePaneChain,paneHost,paneNotches}`.

- The window is the sidebar plus at most **three panes in a fixed order: channel, quest, errand**.
- Opening a quest from the sidebar shows the quest alone. The channel is folded behind a small tab ("notch") on the quest's edge. A channel already on screen stays.
- The third place holds one thing: the selected errand, or the New errand box. The box stays folded until asked for.
- Opening another errand **replaces** the one in the third place. Errands never pile up.
- Opening a reply line replaces everything to its right.
- A pane has no Close. It can be **folded** (to a notch) or **expanded** (the others fold). Opening a thread leaves the expanded view.
- A narrow window folds the earliest panes first, so the channel goes first and the deepest conversation stays.
- Dragged widths are shared by all quests; **Equal widths** resets them.
- Nothing about open errands is saved per quest: choosing a quest again lands on the quest, and reveals it if folded.
- The notch beside the quest, **Errands**, carries the state of the most urgent errand and opens the errand list as a tab inside the quest pane.
- Phone: one pane at a time, chosen on a floating bar; a choice lands in its chat; Back goes up one level.

### 0.3.0-Experimental (`469105e4`)

Sources: [realm-workspaces specifications](../capabilities/realm-workspaces/specifications.md), `apps/app/src/shell/arrangement/`, `apps/app/src/shell/{paneHost,paneRequests,usePaneOpening,usePaneCommands,paneHostRules,paneChrome,phonePanesRules}`.

- Each quest has its own free layout, up to **4 columns and 2 rows** (8 panes), saved on the device and restored.
- An errand opens as a **new** pane immediately right of the pane it was asked from (from the sidebar: right of the quest). Existing panes stay.
- With no free column it goes below, or in another free slot. With 8 panes it replaces the least recently used one and says so.
- Asking for an errand already open only focuses it.
- When panes no longer fit (380 px each), the **least recently used** folds, wherever it is.
- Each pane has a drag grip, Expand, Fold, and a menu: Split right, Split down, Move left/right/up/down, Reopen last closed pane, Pin/Unpin, Close.
- Closing the quest's only pane shows the Outpost's channel instead. Folding the New errand box closes it with no notch; a folded or closed channel keeps a notch on the first pane.
- The channel stays beside the next quest you open if it was open, and is also part of any saved layout that included it.
- Pins in the sidebar reopen a quest's layout; the sidebar no longer lists a quest's errands.
- Phone: one pane; a quest with several saved panes opens a sheet listing them, and one with a single saved errand pane opens on that errand.

### Where today's behavior is likely confusing

Derived from the code; none was reproduced in a running app, and the owner has not named which of these they hit.

1. **Errands pile up.** Each one opened adds a column and stays after it finishes (only archived or deleted ones drop). Reading five errands in turn leaves five panes.
2. **New panes push in beside the quest.** The newest sits between the quest and the older ones, so everything else shifts.
3. **Panes vanish on their own.** On a laptop-sized window only about three fit; the next one folds whichever was used longest ago, which can be the quest itself.
4. **Choosing a quest may not show the quest.** If its conversation was closed or folded when you left, choosing it from another quest restores that layout. A second click is needed.
5. **The quest can come back in the wrong place.** Brought back after closing, it opens to the right of the pane in use, possibly right of its own errand.
6. **Expand sticks.** It folds all other panes and saves that. The quest reopens that way, each pane is brought back one by one, and Equal widths does not unfold them.
7. **"Split right" does not split what you see.** It opens a New errand box, and is missing on Ritual quests.
8. **Fold and Close are hard to tell apart.** Both sit on a pane. A folded errand leaves a notch to bring it back and a closed one does not; folding the New errand box closes it.
9. **Pressing sometimes seems to do nothing.** An errand already on screen only receives focus.
10. **Every quest looks different.** Layout, channel presence, widths and folds differ per quest and per device, so the same click gives different screens.
11. **The phone may not land in the chat.** A quest can open on a pane sheet or on the last errand, where Pre-Alpha landed in the chat chosen.

## 3. Recommended improvements on Pre-Alpha

Base: Pre-Alpha's fixed channel, quest, errand; no splits, saved layouts, drag, or Close/Move menu.
Each item below can be taken or refused alone.
These are proposals; any departure from the Claude Projects shape is stated.

### A. The third place becomes the quest's errand panel, grouped by state

When no errand is selected, it lists the quest's errands, grouped, with New errand at the top.
It replaces the empty New errand box and the Errands tab as a second route to the same list.

```
sidebar | quest conversation          | Errands            + New
        |                             | WAITING ON YOU  1
        |  you: fix the login         |  ! Reproduce the bug
        |  [errand: Reproduce  >]     | WORKING         2
        |                             |  * Write the test
        |                             |  * Check the docs
        |  [ message...             ] | DONE            4  >
```

From Claude: the Overview pane's state groups.
Outlore's groups would use its own states (Ready for review and Landing have no equivalent today).
Departure: Claude's panel also has Context and Scheduled tasks; not proposed here.

### B. An errand opens in that same place, with one way back

Pressing an errand, in the conversation or the list, swaps the panel to it. The quest conversation never moves.

```
sidebar | quest conversation          | < Errands   Reproduce the bug   x
        |  (unchanged)                |  ...errand messages...
        |                             |  [ message this errand...       ]
```

`< Errands` returns to the list; `x` closes the panel.
From Claude: a thread opens in the Overview pane.
The back and close controls are Outlore's proposal; Claude's own are unverified.

### C. One button opens and closes the panel, and shows when something waits

```
quest title ................................ [panel]•
```

A fixed button at the top right replaces the fold, expand and notch gestures for this panel.
A dot appears while it is closed and an errand waits on you; opening it shows **Waiting on you** first.
From Claude: the side panel button and its dot.
Pre-Alpha's Errands notch already showed the most urgent state; this makes the place stable and the meaning narrower.

### D. Choosing a quest always lands on its conversation

The panel keeps the open or closed choice you last made, for all quests, and shows the list, never a leftover errand.
A link to an errand (Chronicle, reply line) opens that errand directly.
Pre-Alpha already lands on the quest; the single remembered open/closed choice is new.
This is Outlore's choice for predictability: what Claude restores is unverified.

### Possible later

A top row of recently opened or pinned errands in the panel (Claude's 2026-11-13 change, secondary source).
Suggested errands with **Start** buttons in the conversation (the announcement picture) is a conversation feature, not window management.

### Left as in Pre-Alpha

The channel as an optional first pane. Claude Projects has nothing like it inside a project, so removing it would be closer to Claude; it is not proposed, since the owner asked to improve the layout rather than change it.

### Open questions for the owner

- On a narrow window, should the panel cover the conversation, or should the channel fold first as today?
- Should the errand list stay available as a tab in the quest pane once the panel holds it?

## What would settle the remaining doubts

Screenshots of the owner's Claude project, with private text blurred:

1. Desktop, a project open with Overview showing, whole window including the left sidebar.
2. The same right after clicking a thread: this shows the way back and whether the conversation moves.
3. The same two on the phone, if used there.
4. One Outlore 0.3.0 window at a moment that "made no sense", with a line on what had just been pressed.

## 4. The owner's screenshots (received 2026-12-04)

Four screenshots of a Claude project on the desktop, seen in the quest "Rework Realm UI, live dev server".
They hold private work content and are deliberately not copied into the repository; only the window's anatomy is recorded here.
It settles what section 1 could not verify about the thread panel on the desktop.

- **Window**: a left sidebar (actions, Pinned, Recents, the account at the foot), the project's conversation in the middle, and one panel on the right.
- **Panel header**: **Threads** and **Context** tabs and a **+**, with expand and close-panel buttons at the right.
- **Thread list**: a search field with a filter button beside it, then groups headed by status and count (such as "Idle · 1") that fold. A row has a status mark, the title, a small mark beside the title, the age at the right, and one line of latest news beneath.
- **Open thread**: it replaces the list inside the same panel, under the same header. A second line holds a back arrow, the mark and the title, with a mark-as-done button and a "…" menu at the right.
- **Project conversation**: it stays beside the panel while a thread is open, and shows where threads were started as a small line under the message ("1 thread").

Still unseen: the filter's choices, the expanded panel, a narrow window and the phone.
