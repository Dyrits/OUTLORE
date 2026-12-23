# Quest coordination

## Problem and outcome

A user who is new to agents does not know which harness, model, or quest fits a request, and loses track of what is running.
In the Guild Hall, the user talks with Chronicler, the app's assistant, to learn how the app works, find information, and manage realms and quests.

### The global conversation is closed (CHG-1061)

The assistant now lives only in each channel, an Outpost's or a Realm's Borderlands. The one conversation outside them, which the rules below call Chronicler's or Guildmaster's permanent thread, is closed: what an earlier version stored of it is kept, nothing writes to it or runs it, and no thread is told of it. Gone with it are its proposal cards with a tier and an Outpost to pick, its Rituals in a named Outpost, and hearing back from the quests it opened. A channel opens a quest directly, forwards to one that fits, and hears its answer (realm-workspaces). Where the rules below differ, they record what was.

### Chronicler, the assistant (CHG-0173)

From 2026-11-11 the entity formerly called Guildmaster is **Chronicler**, a janitor of the app more than a dispatcher; the Guild Hall keeps its name. Everywhere below, "Guildmaster" reads as Chronicler; the interface and the text the assistant reads say Chronicler (CHG-0177); only the code identifiers, stored columns, request names, and settings keys keep the old name.

- Chronicler never opens a quest on its own. When a request calls for one, it proposes it in the conversation as a card: title, realm (and its folder), and the Companion it would use, with a **Create** button; the owner picks the realm on the card (the proposed one preselected, or the Borderlands) before creating; realms tied to no folder are not offered yet.
  The card also offers the Companion by tier and custom preset: Default, each of Light, Balanced, and Heavy, and any custom preset the owner set in the Workshop (`apps/app/src/conversation/suggestionChoices.ts`), with the one Outlore proposed preselected; with none set it only says the quest starts on the default Companion. The harness, model, and effort pickers stay behind "Customize the Companion" (CHG-0179). A preset's chip carries its backups, and the quest starts with them (provisional, [companion-presets](../companion-presets/specifications.md#provisional-choices)). Nothing starts until the owner presses it.
- Outlore explains how the app works, and manages realms and quests at the owner's request, each operation under its existing rules and confirmations.
  It explains from the app guide, a short user guide shipped in the service (`appGuideTopics.ts`) that it reads topic by topic with `read_app_guide`, so the guide is not part of every turn; it answers only from the guide and says it does not know when the guide does not cover a question (CHG-0211). The guide names the settings screen as the sidebar does, the Workshop, and says what is not built.
- The delegation below (matching with `find_missions`, tiers, hearing back from a quest it opened) is kept, but the opening of a quest follows the proposal above.
- Scope over time: Outlore is meant to be able to do everything the app does, usually asking the owner to delegate the work to a quest. Realms and quests can be deleted; archiving an empty ordinary quest without messages or token use deletes it instead. Chronicler creates and renames realms and proposes quests; deleting realms and other management operations need further work.
- Guild Hall as a hub (agreed 2026-11-11, CHG-0176 and CHG-0189; built in CHG-0188): the page is the hub, and Chronicler's conversation is a panel, not the page (see Place). The hub opens with a line saying how many quests wait for the owner. Under it a band of five figures, each with an icon: two about now (quests waiting for the owner, tinted while any wait; quests underway) and three from the recap of the period since the owner's last visit, or of the last 24 hours at the first (quests finished; what the turns used, the cost marked as an estimate where it is one, else tokens; Rituals run). Then the quests that wait (in Attention, failed, or with a result to confirm; hidden when none) as cards whose edge and tint give the reason; recent activity (the five quests touched last) as a list of rows with crest, title, realm, state, and how long ago, with a "View all" link to the quest board; and the quests finished in the period, the latest five named. Each card and row opens its quest. The start of the period is fixed while the owner stays. On a wide window the finished quests stand beside the rest (CHG-0191). Quick links are not built.

## Agreed behavior

### Place

On desktop, the [conversation panes](../conversation-panes/specifications.md#main-conversations-and-channels) put Chronicler in each realm and Borderlands chat. Chronicle is a separate cross-realm destination. On a narrow window or phone, the top-bar Chronicler button was removed in CHG-0773; Chronicler lives in each realm and Borderlands chat and in Chronicle. The rules below describe the earlier hub and panel layout.

- Guild Hall contains one permanent thread outside every quest, where the user talks with Guildmaster.
  Its entry is pinned at the top of the dashboard, on the desktop and on the phone, and its thread cannot be deleted, archived, or ended.
- Guild Hall is the place the rail's first entry leads to: the hub fills the screen. Chronicler's conversation is one panel the owner folds back, on every screen (CHG-0189, CHG-0190): the top bar's "Chronicler" button opens and folds it (a window with no top bar has a pill "Ask Chronicler" at the content's lower right corner instead). It opens as a column at the window's far right, past the quest panel (CHG-0192), beside every screen, the Guild Hall's hub included (CHG-0193), and as a card floating over the screen on a narrow window. On a wide window the top bar spans the whole window, up to the "Chronicler" button at its far right, and the panes stand below it with a line between each: the sidebar, the screen, the quest panel, and Chronicler's column, which makes four at once (CHG-0194). The quest panel and Chronicler's panel have no ✕ (the top bar's icon and button hide them); each is dragged by its left edge, as the sidebar by its right, between the width it opens at and a quarter of the window, and the width is remembered. A narrow window with no top bar keeps the ✕ on Chronicler's card and on the quest panel. Its header has an expand button: the conversation then fills the whole content area, the sidebar staying, until restored; expanded is not remembered. Whether it is open is remembered; a realm chosen on a realm's page for the next message opens it. The owner picks the realm on the proposal card, and a message sent from a realm's page still carries that realm.
  Every action Guildmaster takes shows in the conversation as a card: the quest or Ritual it opened, created, or continued, with a link, and the Companion it chose.
  A button beside Guildmaster's confirmation names the action and opens the quest or Ritual.
  It wraps below the confirmation in narrow windows and appears on its own until the confirmation is written.
  Each report from a quest it opened (a result, Attention, a failure) likewise puts a button that opens that quest on the right of Guildmaster's reply to it.
- A setting hides Guild Hall, which is shown by default.
  Guildmaster's spending appears on the dashboard like a quest's, and it can have its own [budget](../budget-control/specifications.md).

### What Guildmaster does itself

- Guildmaster can access all information and resources managed by Outlore: Realms, the Borderlands, errands, conversations, journals, lore, Rituals, and app configuration, including retained archived information.
- It answers information requests and manages the app directly in the Guild Hall.
- It manages resources at the owner's request, including moving quests, changing their state, renaming them, and managing lore, Rituals, settings, and budgets.
  Each operation keeps its existing rules and confirmations.
- It delegates work by opening quests rather than threads beneath itself.
  Since it belongs to no quest, it does not show the off-topic suggestion.

The owner agreed to this expanded role on 2026-11-10 (CHG-0132).
The additional search and management operations still need design, implementation, and verification.

### Rituals

- A realm conversation, quest, or errand can propose a [Ritual](../rituals/specifications.md) with `create_ritual`. Ordinary quests and errands can propose an edit with `edit_ritual`. Outlore asks the owner for each proposal.

### Opening a quest

- The owner can start a quest through Guildmaster or [directly from a Realm or the Borderlands](../mission-tracking/specifications.md#starting-a-mission).
  Direct creation starts a new quest without Guildmaster's matching or tier-selection turn (CHG-0133).
- When a realm page sends a request to Guildmaster, it includes the selected realm.
  Guildmaster checks for matching quests and places any new quest in that realm.
  The selected realm determines the initial placement; later changes follow the [quest move confirmation](../mission-tracking/specifications.md#quest-placement-and-moves).

- Guildmaster first looks for quests that fit the request with `find_missions`, which searches each quest's title, briefing, and opening request, and weighs an exact ticket key or link above plain words, so two requests about one ticket meet and offers **Continue in** for up to 3 matches, as the [off-topic suggestion](../thread-tree/specifications.md#off-topic-requests) does. When nothing matches, it still proposes a new quest as a card (CHG-0173); it opens none itself.
- A Ritual is not offered as a matching quest.
- Settings hold a default model and up to three optional tiers (Light, Balanced, Heavy), each a harness, model, and effort, and its backup Companions (companion-presets). Guildmaster picks a tier from how complex the request is, or the default when no tiers are set.
- Guildmaster picks the workspace the request implies, for example "fix the login bug in Outlore" picks the Outlore workspace, or none. Given a repository link, it clones the repository with `clone_repository`, or reuses its earlier clone, and proposes the quest there (see [workspace-attachment](../workspace-attachment/specifications.md#cloning-a-repository)).
- Its reply says in one sentence what it proposed, naming the tier only when it passed one, for example "Proposed on Balanced"; the card shows the realm and Companion, and the quest links from the card once the owner opened it.
  The user can change the harness, agent, model, and effort afterwards through a handover, or change the workspace through a [whole-quest move](../mission-tracking/specifications.md#quest-placement-and-moves).
- The new quest's top thread starts as **Open as new quest** does: with the request, global skills and intel, and nothing from another quest.

### Hearing back

- A quest that Guildmaster opened tells Guildmaster when it reports its result, enters Attention, or fails, and Guildmaster relays that to the user.
- Guildmaster reads the state of other quests only when the user asks.

### References between quests

- The owner references a quest, errand, or realm with `#` from any message box, Outlore's included, as [thread-messaging](../thread-messaging/specifications.md#mentions-with-) describes (CHG-0181, built in CHG-0182). For the turn it reaches, the receiving thread may read the mentioned quest's journal and message its top thread, or the mentioned errand; the message goes straight to it and the reply comes straight back, without Outlore. A mention is context: the thread decides from the owner's words whether to use it. A thread's own `#` in a message opens nothing.
- Without a reference, a thread, or the user writing in a quest's thread, can write to `@Guildmaster`. Guildmaster finds the quest that fits with `find_missions` and forwards the message there, or answers that none fits.
- Every message between quests shows in both threads as a normal message labelled with the sender's quest. Guildmaster shows it as a compact event line, not a chat bubble, for example "Release notes › Draft → Read my emails › Triage", and it stays out of Guildmaster's context.
- The [chatter guard](../thread-messaging/specifications.md#chatter-guard) applies to each pair of threads, across quests too.

### Context

- Guildmaster has no journal.
- Each turn, Guildmaster starts with its instructions, global intel, the dashboard as text, and its 20 latest messages. The dashboard comes in full every turn; intel a resumed session still holds is not repeated, on [scoped-intel's terms](../scoped-intel/specifications.md#recall) (CHG-1044). The local service summarizes older messages.
- The dashboard as text lists up to 60 of the most recently active quests that are not archived, one per line: title, state, workspace, the first sentence of its briefing, and last activity. When there are more, a line gives the number of older quests not listed. Rituals are listed separately, with their spending like a quest's (CHG-0616). The local service builds it from stored data; Guildmaster never maintains it.
- Each message the owner writes to Outlore carries where they had it open from (CHG-0193): the quest when a quest is open, named from the stored title, else the screen's name as the sidebar gives it (Guild Hall, Settings, Rituals, the quests of a realm, and so on). Outlore reads it as a note after the message, not shown in the owner's message, so that "this quest" or "this page" means that screen; it reads the quest's journal or the settings only when the answer needs them.
- Guildmaster can retrieve full journals, conversations, its own older messages, and other app information as needed to answer the owner's request.
  It retrieves information when needed instead of loading all app data into every turn.

### Lore

- Guildmaster follows the access exception in [lore scopes](../scoped-intel/specifications.md#scopes) and the save, change, widening, and deletion rules in that capability.

### Guildmaster's own settings

- The user chooses Guildmaster's harness, agent, model, and effort like any thread's. They are prefilled with the cheapest model available on the first installed harness, and the user can hand Guildmaster over at any time.

## External contract

Guildmaster uses these thread tools in addition to `find_missions`, `suggest_mission`, `send_thread_message`, the intel tools, and `read_journal`, which for Guildmaster takes the quest to read (another thread may pass a quest only when the owner mentioned it in the current turn, CHG-0181) (see [0005](../../architecture-decision-record/0005-thread-tools-over-mcp.md)):

| Tool | Purpose | Arguments | Answer |
| --- | --- | --- | --- |
| `suggest_mission` | Ask where a request goes, or open a quest for it | The request, a title, the ids of matching quests (none when nothing fits) | What the owner chose, or that the quest opened; a channel's assistant with no matching quest opens one at once when its turn holds a message of the owner, and asks the owner otherwise or when it cannot open (realm-workspaces; CHG-1062) |
| `create_realm` | Make a realm | A name, optionally a folder | Done once authorized by provenance (below), or a refusal: not authorized, a folder a realm already has, or a folder that does not exist. A duplicate active name is warned and needs confirmation |
| `rename_realm` | Rename a realm | The realm's name or folder, the new name | Done once authorized, or a refusal: not authorized or an unknown or ambiguous realm. A duplicate active name is warned and needs confirmation |
| `create_ritual` | Create a [Ritual](../rituals/specifications.md) for a repeating request | The instruction, a title, a schedule preset; optionally a tier, harness, model, and effort | Once the owner allows its question (always asked), the Ritual's title, schedule, and Companion (its scope empty), or a refusal and its reason |
| `edit_ritual` | Propose a change from a quest or errand | A Ritual ID or exact title in the quest's realm, and the fields to change | The updated title after owner approval, or a refusal with its reason |
| `act_on_mission` | Stop threads, mark Done, archive, or rename, at the user's request | A quest, an action, and for renaming a title | Done once authorized, or a refusal: not authorized, or the quest or its threads at work changed meanwhile |
| `read_settings` | Read the user's settings | None | The settings as JSON, and the names it may not change |
| `change_setting` | Change one setting, at the user's request | The setting's name and its new whole value as JSON text | Once authorized, what changed, from what to what; or a refusal: not authorized, an unknown setting, a value the setting does not accept, or one of the approval level, budgets, price fetching, and permission to run outside the sandbox without asking, which only the user sets in the Workshop |
| `read_app_guide` | Read the app guide, to explain how Outlore works (CHG-0211) | Optionally a topic id, or a few words of the question | With none, the list of topics; else the topic or topics that fit, or that the guide does not cover the question (Outlore then says it does not know) |
| `read_control_history` | Read Guildmaster's older messages | A query or a starting point | The matching messages |

Only Guildmaster can call these tools, except the Ritual tools above, `suggest_mission`, which any thread calls for an off-topic message, and `act_on_mission` and `change_setting`, which a Ritual's own thread may also call (its runs act unasked only within the Ritual's reviewed scope). Any thread can address Guildmaster with `send_thread_message`.

**Structural actions by provenance** (CHG-0208, replacing the quoted-words check of CHG-0174 and CHG-0193 and the one-click guards tried before it). The service derives the operation, its resolved target, and its new value from the tool call; the model supplies no evidence (the tools take no `quote` and no snapshot). Authority comes from the owner:
- **The owner's own words**: one of the owner's messages delivered to the calling thread's current turn names the action, its target, and its new value where it has one, plainly: in one sentence that is not a question, one request with the action's words, the target's exact name (at least 3 characters, not inside a longer name of another target, and with no other target beside it), then the new value, and no negation, doubt, or other action, in that sentence or in any other sentence of the message that takes it back ("Archive Weekly report draft." runs; "Don't archive …", "Maybe archive …", "Should I archive …?", "Archive Report. Actually, keep it." and "Report is done." ask); a target that two quests share by title is never named plainly; a folder path is not found inside a longer one (CHG-0274). Agent proposals to create or edit a Ritual always ask because a Ritual runs unattended. It runs with no question and leaves a line, Allowed by message, quoting the owner's words. Messages from earlier turns, from other threads (reports, briefings), agents' replies, the service's message that starts a Ritual's run, and a suggestion's text the owner continued into the quest (an agent wrote it; the owner only chose where it goes, CHG-0280) never count.
- **A Ritual's reviewed scope**, during one of its runs only: an entry naming exactly that operation, target, and new value (see [Rituals](../rituals/specifications.md)); it runs and leaves a line, Allowed by permission.
- **Otherwise one question**, Allow or Deny (never Always allow), naming the exact action and target, for example "Archive the quest "Weekly report draft".", through the same open-question list and card as action approval. Marking Done or archiving a quest with threads at work always asks, naming the threads it stops.
- The action runs once, only if its turn, target, value, and threads at work are the same as when it was authorized; otherwise it is refused and nothing changes. Stopping Guildmaster withdraws an open question. The Guildmaster identity check, the settings kept for the owner, and the Stop snapshot stay as before.
Direct creation uses the app's service interface; it does not grant ordinary threads access to Guildmaster-only tools.

The table covers the existing coordination tools.
The additional search and management tools for CHG-0132 need a contract and service-enforced access checks, following [ADR 0005](../../architecture-decision-record/0005-thread-tools-over-mcp.md).

## Acceptance and validation

- **Automated, with a fake harness**:
  - Guild Hall pinned, its conversation never deletable or archivable, and its entry hidden by the setting;
  - app-wide information requests answered in the Guild Hall without creating a quest;
  - retrieving information from conversations, journals, archived quests, and lore across all scopes and realm placements;
  - managing app resources at the owner's request with the same operation-specific rules and confirmations as the interface;
  - Guildmaster's app-wide access leaving ordinary threads' scoped visibility unchanged;
  - matching quests offered as Continue in before a new quest opens;
  - direct realm creation bypassing Guildmaster, while requests addressed to Guildmaster retain quest matching;
  - the tier picked from the request's complexity, the default when no tiers are set, and the choice shown in the reply;
  - the result, Attention, and Failed of a quest Guildmaster opened reaching Guildmaster, and nothing from quests it did not open;
  - Guildmaster acting on a quest only at the user's request, with the dashboard's confirmations;
  - a referenced thread in another quest receiving a message and replying directly, a quest reference reaching its top thread, and a message to another quest without a reference refused unless sent to Guildmaster;
  - `@Guildmaster` forwarding a message to the matching quest, or answering that none fits;
  - cross-quest messages labelled in both threads, shown as event lines in Guildmaster, and kept out of its context;
  - the chatter guard pausing two threads in different quests;
  - Guildmaster's starting context: the dashboard as text, global intel, and its 20 latest messages, with older ones summarized and retrieved when needed;
  - Guildmaster saving global intel only after approval.
- **Human acceptance**: on the desktop and on the phone web app, the user asks Guildmaster for 3 different tasks, sees one continue an existing quest and two proposed as new quests on different tiers, which the user opens from the cards, gets told in Guildmaster when one needs them, and has a thread in one quest ask a thread in another a question with `#`.

## Requirements

- [Approval per action](../../requirements.md): Guildmaster's global intel saves and its actions on quests each need the user, and an approval never carries over.
- [Single user](../../requirements.md): one Guildmaster per installation.
- [Local data](../../requirements.md): Guildmaster's history stays on the user's computer.

## Dependencies

- [quest-tracking](../mission-tracking/specifications.md): the dashboard, quest states, and ending quests.
- [thread-tree](../thread-tree/specifications.md): `find_missions`, Continue in, and how a new quest starts.
- [thread-messaging](../thread-messaging/specifications.md): messages, references, and the chatter guard.
- [quest-journal](../mission-journal/specifications.md): the briefings Guildmaster reads.
- [scoped-intel](../scoped-intel/specifications.md): lore access and changes at each scope.
- **thread-handover**: changing a quest's or Guildmaster's harness and model.

## Exclusions

- Work delegated to quest threads, which Guildmaster coordinates from the Guild Hall.
- Guildmaster acting on quests on its own initiative.
- More than one Guildmaster.

## Provisional choices to review

- **Provenance wording** (CHG-0208): the owner's words count in English and French, with the action's verbs, and a realm or Ritual named as such; anything less plain costs one question. A setting counts only by its exact name and value, so a setting change mostly asks.
- **Stop** takes no confirmation when the owner named it, as the dashboard's Stop does not; when Guildmaster proposes it, it asks once.
- **A quest reports once its turn has ended**, so its closing reply travels with the report; a quest that stands in the same report is not told twice, and one that leaves it is told again later.
- **Hiding Guild Hall** removes its rail entry and opens the window on the quests; the screen is still where a realm page's message goes.
- **Tiers** are optional Companions; a tier not set, or no tier, starts on the Settings default, never on Guildmaster's own cheap Companion. Guildmaster's own Companion starts on Claude Code's cheapest model (Haiku) when the default harness is Claude Code, and on the harness's own default otherwise.
- **Not built**: the 20-message window with older messages summarized (the harness session carries the conversation); the event lines in Guildmaster for messages between quests (the `#` references themselves are built, CHG-0182, moved from `@` in CHG-0777); Guildmaster's spending on the quests' dashboard (it shows on its own screen).
