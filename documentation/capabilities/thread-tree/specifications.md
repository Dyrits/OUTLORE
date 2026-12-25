# Thread tree

Technical design: [proposed blueprint](blueprint.md), including the first slice's staged acceptance.

## Implementation status · 2026-11-15

The agreed behavior below includes unfinished work. This source review is not a fresh live-provider or device test.

- App-owned errands are built: the owner or `open_thread` creates a persisted thread, with its own harness, account, model, effort, and backups. Children currently inherit the parent's workspace; an independent workspace and an agent definition are not implemented options; `open_thread` takes `ownCopy` (CHG-0441), which the owner's own opening does not offer yet ([tree.ts](../../../packages/service/src/work/tree.ts#L125), [threadToolHandlers.ts](../../../packages/service/src/work/threadToolHandlers.ts#L67-L75)). Beneath a Ritual, the Ritual's own runs open as errands of this kind (CHG-0616, [rituals](../rituals/specifications.md)).
- Thread messaging, results, stopping, deletion, and the shared journal are implemented. Whole-quest moves and the nested main sidebar are built, although their older agreement notes below originally said implementation was pending ([questMoves.ts](../../../packages/service/src/work/questMoves.ts#L13-L60), [sidebar.tsx](../../../apps/app/src/shell/sidebar.tsx), [working state](../../work-in-progress.md#quest-moves--2026-11-11--built-and-checked-owner-review-pending)).
- Native subagent tools are disabled in the current adapters in favor of `open_thread`. Mirroring a harness-native subagent into an independently steerable Outlore thread is not built ([Claude Code](../../../packages/service/src/harness/claudeArgs.ts#L34-L44), [Codex](../../../packages/service/src/harness/codex.ts#L72-L86), [OpenCode](../../../packages/service/src/harness/opencode.ts#L146-L165)).
- Starting-context measurement and the owner's size warning are built; automatic summarization is not. Skills have only the partial implementation described in [tool and skill loading](../tool-and-skill-loading/specifications.md#implementation-status--2026-11-15).
- The concurrency limit is currently a constant, not a setting ([treeLimits.ts](../../../packages/service/src/work/treeLimits.ts#L5-L6)). Phone push notifications remain unbuilt; the phone UI is built (see [conversation panes](../conversation-panes/specifications.md#the-phones-tabs)).

## Problem and outcome

Work with AI agents spreads across disconnected chats, and subagents run out of sight. A mission's work forms one tree of threads that the user and agents grow, so the user can see, follow, and steer every piece of work, whichever harness, agent, model, and effort carries it.

## Agreed behavior

### Threads and missions

- Every thread has its own identifier and at most one parent thread. A thread with no parent is a mission's top thread, except Guildmaster (see [mission-coordination](../mission-coordination/specifications.md)); the mission is that thread and every thread beneath it.
- The user can open a thread beneath any thread, or a new mission. A thread can open threads only beneath itself.
- Each thread shows its harness, agent (when one is chosen), model, effort, workspace (or none), state, and spending.
- Moving a quest moves every thread beneath it together, only while none is running; the destination changes every thread's workspace and shared realm lore as specified in [mission tracking](../mission-tracking/specifications.md#quest-placement-and-moves) (CHG-0130).

### Quest tree visibility

- The main left sidebar contains the quest tree, nested beneath Realms or the Borderlands as defined in [mission tracking](../mission-tracking/specifications.md#left-navigation-structure).
- There is one navigation sidebar on the left and one details sidebar on the right; no second quest-tree sidebar sits beside the left navigation (CHG-0135, agreed on 2026-11-11).
- Creating the first errand or deleting the last changes the nested sidebar tree without adding or removing another column.
- The main quest remains accessible from the sidebar when viewing an errand.
- Thread navigation stays accessible when the sidebar is collapsed or hidden on a narrow screen, and the Back to quests link remains available.
- The original no-new-tabs rule was superseded by the Companions tab and the [panel ownership agreement](../thread-panel/specifications.md#panel-ownership-across-navigation); the quest tree remains in the main left sidebar.
- Agent validation covers quests with no children, creating and deleting children, folded children, selecting a child and returning to its quest, collapsed navigation, the narrow-screen back link, and the absence of a duplicate left tree column.
- Human acceptance checks the appearance and conversation space in the running app.

### Opening a thread

- A new thread copies its opener's harness, agent, model, effort, and workspace, unless the opener chooses otherwise, including no workspace.
- When the user opens a thread, these settings are shown and can be changed until the user sends its first message.
- A new thread starts with:
  - the opener's request;
  - the briefing and its 20 latest entries (see [mission-journal](../mission-journal/specifications.md#reading));
  - the intel and skills in scope for it;
  - a line saying how many messages its opener has and that `read_parent_messages` reads them.
  - on its first turn only, when the owner opened it with a message of its own: its opener's last 5 messages, each clipped to 500 characters (owner, 2026-11-25), since a short request such as "fix this" leans on them and a thread cannot tell what it is missing.
  An errand an agent opens (its request is meant to be complete), an errand a Reply opens (the anchored message is its context), and an aside get no such messages.
  Beyond those last messages none of the opener's conversation is included (owner, 2026-11-25: was the opener's messages since the journal's last change log entry, up to 40, captured when the thread opened and re-sent with every turn).
  The thread reads what it needs: `read_parent_messages` gives the opener's latest messages newest first, pages back with `before`, and with `query` gives the best matches for some words, each as a short excerpt (full-text search with word endings and prefixes, any of the words matching and more of them ranking higher; no embeddings).
  An aside has no access to its opener's conversation.
- When this starting context would take more than 25% of the chosen model's context window, the user is warned before the thread starts, with the choice of a model with a larger window or trimming intel.
  An errand a Reply opens has no message to send when it opens, so the warning stands in its pane, above its composer, until its first message is sent (owner, 2026-11-25, CHG-0751).
  It reads the same preview as the new-errand form, for the errand's own model and the quest it hangs from, with a request of nothing; the choice of a larger model changes the errand's own model (a handover before its first turn), and trimming intel opens the intel for the errand.
  Sending the first message is never refused for this reason: the warning advises, as Start anyway does.

### Subagents

- Every subagent a harness starts appears as a thread beneath the thread that started it.
- Where the harness allows it, subagents are opened as full threads (see [0007](../../architecture-decision-record/0007-subagents-become-threads.md)).
- Otherwise the subagent is mirrored: its thread shows everything it does. A message the user writes there is queued; when the subagent finishes, the thread continues as a full thread from its history with that message. The user can instead choose to interrupt it and continue it at once.

### Threads opened by agents

- The setting **Show threads opened by agents** is on by default.
- When it is off, the threads an agent opened fold into the thread that opened them, which shows their count, for example "+3 threads". The user can unfold them.
- A folded thread still appears when it enters Attention or Failed.
- Folding changes only the view. Folded threads still exist, run, and receive messages.

### Thread states

CHG-0135 and CHG-0136 remove Done from quests and errands, as defined in [mission tracking](../mission-tracking/specifications.md#mission-state). Update, 2026-11-17: the owner decided that Done stays (see the update there); this sentence records the 2026-11-11 agreement.
The interface presents idle, running, or Summons; waiting, failure, and stopped conditions remain visible details, and a failure needing the owner produces Summons.

Update, 2026-11-20 (CHG-0599): the statuses and their roll-up are agreed in [mission tracking](../mission-tracking/specifications.md#mission-state), where a status and its displayed name are one word: Fresh, Underway, Waiting, Attention, Failed, Resting, Stopped, Fulfilled, Archived. In the table below, read Running as Underway, Idle as Resting (with no separate `isYourTurn` flag: Resting is the owner's turn), and Done as Fulfilled.

| State | Meaning |
| --- | --- |
| Running | A turn is in progress. |
| Waiting | It waits for a reply or for a thread beneath it. |
| Attention | It waits for an approval, an answer, a raised budget, a missing workspace folder, or a tool or skill loading problem that prevents a turn. Shown prominently and sent as a phone notification. |
| Idle | No turn in progress and nothing awaited. After a turn that ended normally the thread and its quest also carry `isYourTurn`, shown as a teal dot in the sidebar and the quest list instead of the grey one (CHG-0513); the state stays Idle. |
| Failed | Its harness failed; the user can hand it over to another. |
| Stopped | A thread held by an earlier stop or a separate lifecycle operation stays stopped until resumed. |

Update, 2026-11-20: Stop ends the current turn and returns the thread to Resting; a new message starts the next turn without Resume.

### Off-topic requests

- When a message from the user clearly shares nothing with the mission, judged by the thread's agent against the briefing, the thread does not answer it. Merely unexpected messages do not count.
- The thread first looks for other missions that fit the request, by their titles, briefings, and opening requests. A shared ticket key or link weighs more than plain words. Every ordinary mission that is not deleted counts, whatever its state, except the caller's own mission and Chronicler's, and except a Fulfilled or Archived mission that ended more than the owner's setting ago, 14 days by default (its finish time, or its last activity when it has none); Rituals are excluded (a Ritual is not a mission since CHG-0616).
- It then shows a suggestion as one list of destinations, with no Realm or Companion chips until the owner presses **Change** on the new-mission row (CHG-0739):
  - **Continue in "mission title"**: one for each matching mission, best match first, at most 3, each showing that mission's state;
  - **Open as new mission**;
  - **Keep as aside**.
- **Continue in** sends the off-topic part to that mission's top thread as the user's message, steering or queued as the user's default sets.
  As with any message, it continues an idle quest or reopens an archived quest.
- A setting lets the thread open a new mission without asking when no other mission matches.
- **Open as new mission** opens a new mission whose top thread starts fresh with only the off-topic part of the message. Nothing from the current mission is preloaded: no journal, no messages, no workspace. Global skills and intel stay available to it, as to any thread. Its harness, agent, model, and effort copy the current thread's, and the user can change them before it starts.
- **Keep as aside** opens an aside beneath the current thread. It starts with:
  - the off-topic part of the message;
  - the briefing;
  - a note that the message went off the mission's topic and was put aside;
  - the rule that whenever the conversation comes back to the mission, the aside informs its parent with a thread message saying what is relevant.
  An aside does not update the journal itself; its parent decides what to record.
- Either way, the original thread keeps the message with a link to where it went (for example "Moved to mission: Read my emails") and carries on as if the message had not been sent to it.

### Results

- A thread reports a result when its work is done.
  An errand's result goes to its parent as a thread message (see [thread-messaging](../thread-messaging/specifications.md)), whatever the parent is doing.
  An errand whose turn fails with no backup left tells its parent the same way, without the failure's text (the failed thread shows it), unless the parent failed itself or the failed turn had already sent its result; a stop or an interrupt tells nothing (CHG-1038).
  Reporting a result leaves the thread idle unless it has further work or needs the owner; it does not archive the quest.
- A thread can report its result while threads beneath it still run; their results reach it whenever they come.
- Writing in an idle thread continues it; an explicitly stopped thread still requires resume.

### Stopping

- Stopping a thread stops only that thread. Threads beneath it keep running and can still message it.
- Messages that reach a stopped thread are kept, and it stays stopped until the user resumes it. The tree shows how many messages wait, for example "3 messages waiting".

### Archiving an errand

- The owner can archive an errand on its own, from its sidebar row or its conversation header's menu (an icon there before CHG-1073), without archiving its quest (CHG-0516). The quest's own thread cannot be archived on its own: it ends with its quest.
- Archiving stops the errand and the errands beneath it that are at work, archives them with it, and returns a parent left Waiting with nothing at work beneath it to Idle. No confirmation is asked.
- Archived errands leave the sidebar, the quest list, the quest's thread count and its state. The quest's conversation tree lists them under **Archived errands**, and their conversations stay readable.
- **Restore errand** in the errand's panel brings it back with the errands archived beneath it; they stay Stopped until resumed. It is refused while the errand above it is archived.
- A message to an archived errand, from the owner or a thread, is refused with "This errand is archived. Restore it to write in it."

### Deleting

- Deleting a thread deletes every thread beneath it. One confirmation names the count and the running ones, for example "Delete this thread and 5 threads beneath it (2 running)?". Running threads among them are stopped first.
- Deleting a mission's top thread deletes the mission.
- A deletion erases the records in one transaction and removes the attached files and the quest's scratch folder only after it has committed. If erasing fails, the files stay with their records, the threads are no longer marked as deleting (they stay Stopped, visible, and can be deleted again), and the owner sees the failure (CHG-0425).

### Limits

- New errands open directly beneath the quest. An errand agent can post an attributed follow-up in the quest for the owner to open with Reply. Existing descendants keep their parents and history. See [the three levels](../conversation-panes/specifications.md#the-three-levels).
- At most 8 threads run at once in a mission, and threads draw on the mission's budget.
- When a limit or the budget is reached, `open_thread` is refused with the reason shown in the thread, and the thread can wait or ask the user.
- All three limits are adjustable in settings.

## External contract

Threads use these thread tools (see [0005](../../architecture-decision-record/0005-thread-tools-over-mcp.md)):

| Tool | Purpose | Arguments | Answer |
| --- | --- | --- | --- |
| `open_thread` | Open a thread beneath the caller | A request; optionally a short title, a harness, agent, model, effort, workspace, and Own copy (see [workspace-attachment](../workspace-attachment/specifications.md)) | The new thread's identifier, or a refusal and its reason |
| `find_missions` | Find missions that fit a request | The request | Up to 3 matching missions, each with its title, briefing, and state |
| `suggest_mission` | Show the off-topic suggestion for a user's message | The off-topic part of the message, a proposed mission title, and the matching missions | The user's choice, and the identifier of the mission or aside the message went to |

## Acceptance and validation

- **Automated, with a fake harness**:
  - opening by the user and by a thread;
  - copied defaults and their overrides;
  - the starting context, including summarizing when it is too long;
  - each state change;
  - results reaching the parent;
  - reporting a result without a Done state and continuing an idle thread;
  - stopping without cascade, and keeping messages for a stopped thread;
  - deleting with its count;
  - each limit's refusal;
  - mirrored subagents with queued messages;
  - folding threads opened by agents, with their count, and a folded thread appearing when it enters Attention or Failed;
  - the off-topic suggestion and both choices: the new mission's fresh start, the aside's starting context, the link left behind, and the setting that skips the suggestion;
  - an aside informing its parent when the conversation comes back to the mission;
  - matching missions offered first, including idle and archived ones, deleted ones never offered, and Continue in waking the chosen mission.
- **Human acceptance**: on the desktop and on the phone web app, the user follows a mission with at least 3 levels of threads on 2 different harnesses, writes to one of the subagents, and stops one branch.

## Requirements

- [Approval per action](../../requirements.md): an approval in a thread never covers the threads beneath it; only a standing permission, granted for a workspace, a mission, or everywhere, applies to every thread there.
- [Nearly free to run](../../requirements.md) and [Bring your own provider](../../requirements.md): spending is the user's own provider use, bounded by budgets.

## Dependencies

- [thread-messaging](../thread-messaging/specifications.md): carries results and messages.
- [mission-journal](../mission-journal/specifications.md), **scoped-intel**, **tool-and-skill-loading**: provide a new thread's starting context.
- [budget-control](../budget-control/specifications.md): the mission budget threads draw on.
- **thread-handover**: continues mirrored subagents and failed threads.

## Exclusions

- Moving a thread to another parent.
- Sharing threads with other people.

- At startup, a surviving deletion marker is cleared and the thread stays Stopped. UUID scratch folders with no surviving quest are removed through the realm-protection guard. File cleanup failures are logged and retried at the next start without blocking use of the app (CHG-0431).

- If scratch removal fails after the records commit, the deletion succeeds, its attachment files are still removed immediately, and the scratch failure is logged for retry on the next startup (CHG-0432).

Update, 2026-11-20: A fulfilled errand can be reopened with its completion checkbox; it returns to Resting without starting a turn.
