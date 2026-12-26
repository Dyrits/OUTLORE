# Thread panel

## Problem and outcome

A thread's header shows its state and a few links, but not what it runs with, what it costs, or how full its context window is. The owner cannot tell when a long thread is about to lose its early context, or what filled it. The thread panel shows all of that for the selected thread, beside its conversation, and a context gauge says how full the window is and what fills it.

Status: agreed by the owner's instruction to build the backlog entry "Thread panel and context gauge" unattended (2026-11-09). Everything below that the owner did not decide is **provisional** until the owner reviews it (changelog CHG-0079).

## Current layout · 2026-11-20

On desktop, the Quest and Companions tabs belong to each [conversation pane](../conversation-panes/specifications.md#the-window).
The Companions tab shows the presets as tiles with **+ Add a companion**, then the shared chain editor (`PresetChainEditor`) for the selected tile, with no **Custom** entry and no **Edit**/**Done** mode ([companion presets](../companion-presets/specifications.md#agreed-behavior), CHG-1076).
The tiles stand above the editor at every width: in a column, on a phone and in the mini panel.
Choosing a card hands its whole stack to the thread and opens its chain in the editor at once; a thread whose stack matches no preset opens as "Current companion" for saving under a name.
The narrow single-conversation layout uses its existing Quest panel and Companion picker. There, the **Companions** chip under the quest's title opens the phone's **Companion** sheet for the model, effort and permissions (CHG-1077, [conversation panes](../conversation-panes/specifications.md)); the message box's model button still opens the picker. There the panel takes the window's content under **Details**, the quest's name and a way back (CHG-1075).
The panel details below describe the controls regardless of their placement.

## Agreed behavior

### The panel

- The thread's groups live in the quest panel, the window's one side panel, at any width (the owner asked for one side panel instead of two, 2026-11-10, CHG-0109). The panel itself has no inner tabs (on desktop it lives inside the pane's Quest tab) and no link in the thread's header. Each group is a small label above a card; a row has an icon, a name, a short value, and a chevron when pressing it opens something. A plain quest is named by the header over the panel, so the panel starts with its groups; an errand and a Ritual are named at the top of the panel too. It shows, for the selected thread (CHG-1075):
  - **Briefing**: where the quest stands, from its journal's briefing, up to eight lines, or **No briefing yet**. Pressing it opens the journal.
  - **What it knows**: **Journal** (how many entries); **Outpost** (where the quest is; only a plain quest's own thread can press it to move the quest); **Folder** (the thread's folder, **Missing:** and its path, or the quest's own scratch folder); **Lore** (how many entries are in scope and the share of the context window they take, which opens the lore panel); **Skills and tools** (how many tools are on); and **Connectors** (the names of those on for the quest, one still to connect first and marked **needs connecting**; past two, the first and how many more).
  - **Context used**: the context gauge (below).
  - **Companions**: the harness (with the account when it is not this computer's; for any account, including this computer's, its plan limits and budget when it has them, [budget-control](../budget-control/specifications.md#plan-limits)), and the model with its effort. Backups are edited in the Companions tab (below).
  - **Spending**: what this thread alone spent (turns, API cost, tokens counted as subscription use, and the estimated cost as `≈ $1.20`, agreed in [budget-control](../budget-control/specifications.md#estimated-cost), CHG-0126), the quest's budget and usage, as the quest panel shows them.
  - Under them, **Schedule as a Ritual** on a quest that can be, and **Reopen** or **Restore errand** on archived work.
- **Skills and tools** and **Connectors** each open a scrollable panel over the Quest sidebar, with a Back button to return.
- Tools lists Outlore's thread tools and the tools reported by connectors, with their effective state ([connectors](../connectors/specifications.md#a-connectors-tools)).
- The Connectors panel uses quest-wide switches and offers Reset to inherit where applicable. Errands share those choices.
- **An errand's panel** is headed with the errand's own title, and **What it knows** starts with a **Quest** row that names its quest and opens it.
  Errands use the same Archive and Mark as done icons as quests in the conversation header.
  A Fulfilled errand can be reopened with the checked completion icon, labelled **Mark as not done**.
  An archived errand offers Restore errand in its details panel.

### Backup companions

- A thread has an ordered list of backup Companions, at most five, each a harness, an account, a model, and an effort, as a Ritual's fallbacks have (rituals). It is empty at first, or holds the Workshop's list when the thread starts (below).
- In the Companions tab, backups are edited in the shared chain editor (`PresetChainEditor`) under **Order of use**: up to six model-named rows (the Primary plus up to five backups), reordered by drag or a row's **⋯** menu, which also removes it, with **+ Add a model** beneath. Changes stay in a draft until **Overwrite** or **Save as new**, and **Discard** restores the saved chain ([companion presets](../companion-presets/specifications.md#agreed-behavior), CHG-0796).
- When a turn of the thread fails, the thread is handed over to the next backup that differs from its current Companion, the conversation so far carried over and the line saying why (thread-handover, ADR 0006: "Fell back to Codex · gpt-6.1-sol · default effort · Usage limit reached"), and the turn runs again. A backup that cannot be taken, such as one on a removed account, is passed over. When the list is used up the thread stays Failed. The count starts over when a turn completes, when the owner changes the Companion or the list.
- A Ritual's run falls back through the Ritual's own fallback list first (rituals); the run errand's own backup list is empty there.
- The Workshop edits the default Companion's backups in its Companions panel using the same shared chain editor (`PresetChainEditor`, under **Order of use**, up to five backups, reordered by drag or a row's menu, saved with **Overwrite** or **Save as new**, or reverted with **Discard**). It is empty at first. A quest's top thread starts with a copy of it, and an errand starts with a copy of its parent's list. Choosing a Companion preset replaces this: an errand opened with a preset, and a quest opened from Chronicler's card, start with the preset's backups instead (provisional, [companion-presets](../companion-presets/specifications.md#provisional-choices)). Changing the Workshop's list later leaves quests that began already as they were; each quest changes its own from its panel.

- The panel changes with the selected thread and with the thread's work; it is read-only apart from the backups and the quest actions described above.
  Changing a model, effort, or budget stays where it is today.
- The panel is shown or hidden with the quest panel's icon in the top bar.

### Panel ownership across navigation

The following rules describe window-owned panels outside the desktop conversation panes.

Agreed by the owner on 2026-11-13: quest and realm details start closed, at every window width. Navigating to another page, quest, errand, realm, or Workshop section closes page-owned details and Companions pickers and clears their selected tab and Companion. Returning starts closed too; one destination never inherits another's state. This replaces the wide-window open default and the quest board's pinned panel.

The exception is the Companions picker explicitly opened for Chronicler. While Chronicler is open, that picker stays open across navigation and continues to show Chronicler's Companion, not the destination's. Choosing a page's own picker or details replaces it; closing it or folding Chronicler stops the carry-over. Chronicler's conversation itself keeps its app-wide open/closed behavior. The exception applies within one host; changing hosts clears the picker because that host has a different Chronicler conversation.

### The context gauge

- The gauge shows how many tokens the thread's context holds and the chosen model's context window, as a bar and a percentage, with each part of the bar named under it with its tokens (CHG-1075).
- **Used** is what the harness reported for the thread's latest model call in its latest turn: input, cached input, and output tokens together. A thread that has not finished a turn, or whose harness reported no usage, shows "Not measured yet"; a number is never guessed.
- The bar is split into parts: **Instructions** (what every thread receives, the workspace line, the approval rules, and the thread's position), **Lore** (the intel in scope), **Journal** (the quest's briefing and entries), **Messages** (this thread's conversation), and **Tools and results** (everything else the harness reported: tool definitions, tool calls, and their results). The first four are counted from what Outlore sends, about four characters to a token; the last is the remainder of the reported total, never below zero.
- The bar is orange from 80% and red from 95% of the window. No message is sent at either.
- The limit is the chosen model's context window as its harness last reported it in a turn (Claude Code: `modelUsage[model].contextWindow`; Codex: `modelContextWindow`), held to a **soft limit of 272,000 tokens** for every model: a model with a smaller window keeps its own, a model with a larger one (for example 1,000,000) counts 272,000 and the gauge says "soft limit". Until a harness has reported a window for a model, and always for OpenCode, which reports none, the limit is 200,000 (see the lore gauge in [scoped-intel](../scoped-intel/specifications.md)). The starting-context warning and the handover allowance read the same limit.
- When a turn takes the thread's context from under the limit to at or over it, one line in the conversation says so and says what to do: the thread keeps working past a soft limit, and the way to compact is an errand for the next part of the work, which reads the quest's journal (Outlore has no compaction action of its own). The line is written once per crossing, not on each turn past it.
- When Claude Code compacts the conversation (on its own or at `/compact`), a line says "Context compacted", with the token counts it reports.

## Edge cases

- A thread that ended a turn by interrupt keeps the last reported measure if the harness gave one, else "Not measured yet".
- A new thread opened beneath another starts at "Not measured yet", not at its parent's measure.
- Restarting the harness's process or resuming its session does not reset the measure; the next turn replaces it.
- A model change shows the measure against the new model's window straight away; the used count stays the last reported.
- Skills read from the thread's folder at the time the panel is read; a folder that is gone shows the skills from the owner's home only.

## Acceptance

- A thread that reported usage shows its context gauge with parts whose sum equals the reported total, and the remainder never negative.
- A model reporting a 1,000,000-token window shows a limit of 272,000 marked as a soft limit; a model reporting 200,000 shows 200,000; a model with no report shows 200,000. A turn that takes the context from under the limit to over it adds one line saying so.
- A thread with no usage shows "Not measured yet" and no parts.
- The panel's Spending for a thread counts only that thread's turns, while Budget shows the quest's.
- The panel lists the thread's harness, model, effort, and realm as the header does.
- Over 80% and 95% the gauge reads orange and red.

## Not built

- A budget window joined with the gauge (the backlog entry asked whether they should join; for now they stay apart).
- Skills as a part of the gauge: threads do not load skills into their context yet; only the owner's slash names reach them.
- Each model's real window per harness; and a breakdown reported by the harness itself.

## Related

[mission-tracking](../mission-tracking/specifications.md), [budget-control](../budget-control/specifications.md), [scoped-intel](../scoped-intel/specifications.md), [thread-tree](../thread-tree/specifications.md), [tool-and-skill-loading](../tool-and-skill-loading/specifications.md).
