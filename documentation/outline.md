# Outlore

People who work with several AI agents lose goals, context, and spending across separate chats and tools. Outlore gives a single user one place where every piece of work is a mission carried out in a tree of threads: the user or any thread opens further threads on whichever harness, agent, model, and effort fits, hands a thread over to another harness without losing its history, and threads talk to each other in both directions. Success is a mission finished through delegated work the user can see, steer, and pay for knowingly, from the computer or a paired phone.

## Actors

The first build serves one user. The [architecture](architecture.md#future-multiplayer-open-architecture-questions) records the agreements for future hosted multiplayer and the remaining questions about collaboration across installations. Check these boundaries before designing the first build.

- **User**: the one person who owns the installation; starts missions, steers threads, grants approvals, and sets budgets.
- **Harness**: an external agent runtime (Claude Code, Codex, and others) that carries out turns.
- **Provider**: the user's own model account or API key that a harness bills.
- **Trigger source**: a clock, webhook, or external event that starts a routine or workflow run.
- **Connected service**: an outside service (mail, code host, chat) a thread acts on.
- **Paired device**: the user's phone, or the Outlore app on another computer, used to follow and steer threads on a host away from it.

## Capabilities

This is the capability map, including agreed future behavior, not a checklist of shipped features.
Read each specification's implementation status and the [working state](work-in-progress.md) before relying on a capability.
App-managed git worktrees (`ownCopy`) and browser access are built, while repository cloning, per-release web builds, a background host, native-subagent mirroring, full skill/MCP management, workflows, and multiplayer are not built in full.

- **[background check-ins](capabilities/background-check-ins/specifications.md)**: checking selected realms on a daily schedule and bringing relevant quest developments to the owner in realm Missives, with opt-in setup and a configurable Companion in the Workshop (partial: settings and day admission are built; host wiring, Workshop controls, and linked Missives are pending).
- **[realm-workspaces](capabilities/realm-workspaces/specifications.md)**: organizing work in Realms (top-level workspaces such as Personal and Pro, each on one host with its own Crest, theme and Look) that hold Outposts, with a sidebar of search, what needs the owner, Outposts and pinned Arrangements, and panes split up to 4 columns by 2 rows (agreed in CHG-0863, drafted, not built; planned for 0.3.0-Experimental).
- **[mission-tracking](capabilities/mission-tracking/specifications.md)**: creating quests directly or through Chronicler, organizing them in realms or leaving them ungrouped, moving whole quest trees with confirmation, and following their state, threads, and spending.
- **[mission-coordination](capabilities/mission-coordination/specifications.md)**: talking with Chronicler, the app's assistant, to find information across Outlore, manage the app, and coordinate quests and their messages.
- **[mission-journal](capabilities/mission-journal/specifications.md)**: keeping each mission's briefing and change log, read by every thread in the mission and updated as it works.
- **[thread-tree](capabilities/thread-tree/specifications.md)**: opening threads beneath a thread, by the user or by a thread, each with its own harness, agent, model, and effort; every subagent a harness starts shows up as a thread beneath the one that started it, so the user can follow it.
- **[thread-messaging](capabilities/thread-messaging/specifications.md)**: thread messages in both directions along the tree, with replies, interruptions, and inline `@` Companion mentions with framed answers and follow-ups; the user can write in any open thread, including a subagent's.
- **[message-attachments](capabilities/message-attachments/specifications.md)**: attaching images to the owner's messages by pasting, dropping, or choosing files, stored by Outlore and read by the thread's harness.
- **[conversation-terminal](capabilities/conversation-terminal/specifications.md)**: opening the owner's shell inside a message with `!` (and from paired desktop or browser devices when enabled in the host's Workshop), running fenced shell code blocks from messages via their Run button, and sending visible output as context.
- **[thread-handover](capabilities/thread-handover/specifications.md)**: changing a thread's harness, agent, model, or effort mid-thread, with the full history given to the new one.
- **[conversation-panes](capabilities/conversation-panes/specifications.md)** gives desktop a channel, quest and errand pane, a collapsible sidebar, and Chronicle for cross-realm updates.
- **[thread-panel](capabilities/thread-panel/specifications.md)**: showing beside a thread's conversation what it runs with, what it costs, and how full its context window is, and which side panel (details or Companions) is open.
- **[workspace-attachment](capabilities/workspace-attachment/specifications.md)**: attaching threads to one workspace browsed under the allowed roots or cloned from a repository, or to none; with an optional own copy of a git workspace, and changing the workspace of a whole quest tree when moving it while no thread is running.
- **[companion-presets](capabilities/companion-presets/specifications.md)**: naming a choice of Companion, with its backups, as a preset to choose anywhere a Companion is chosen, the Light, Balanced, and Heavy tiers among them.
- **[rituals](capabilities/rituals/specifications.md)**: running a request on a schedule as an entity of the realm beside the quests, each run an errand beneath the Ritual, with fallback Companions and a manual Run now (realm-entity model from CHG-0616 built in CHG-0619); webhook and event triggers are not built.
- **workflow-running**: running a workflow, each step as a thread.
- **[provider-accounts](capabilities/provider-accounts/specifications.md)**: running each thread on the harness and provider account chosen for it, with several accounts per harness, signed in through the harness's own sign-in or backed by an API key stored in the Vault ([ADR 0029](architecture-decision-record/0029-api-key-accounts-keep-the-key-in-the-vault-and-hand-it-to-one-harness.md)).
- **[tool-and-skill-loading](capabilities/tool-and-skill-loading/specifications.md)**: giving every thread its selected global and workspace MCP servers, required thread tools, and skill names and descriptions, with full instructions loaded when used and harness-specific skill preference.
- [Connectors](capabilities/connectors/specifications.md) give threads access to 28+ hosted remote MCP services (OAuth 2.1 browser sign-in and API keys), Apple apps, and Code Mode (`run_code`).
  Manage installation and credentials under **Workshop → Connectors**.
  See the specification for tool permissions and outstanding live checks.
- **[scoped-intel](capabilities/scoped-intel/specifications.md)**: gathering and recalling lore at thread, realm, or global scope.
- **[action-approval](capabilities/action-approval/specifications.md)**: asking the user in plain language before a risky action, one approval per action and thread, with standing permissions for what the user always allows.
- **[budget-control](capabilities/budget-control/specifications.md)**: budgets on each mission, on Outlore, and on all spending over a period, stopping new spending at the limit, shown as horizontal progress bars alongside provider plan-usage status dots and popups.
- [Device pairing](capabilities/device-pairing/specifications.md) lets the owner use a desktop host from another desktop app, a web browser, or the Android app with one pairing code.
  See the specification for device checks and remaining work.
- **[phone-control](capabilities/phone-control/specifications.md)**: threads driving a paired Android phone through six `phone_*` tools gated by per-group switches on the phone (step 1 built; headless virtual-display control in step 2 is a spike).
- **[voice-input](capabilities/voice-input/draft.md)**: local speech-to-text dictation in the desktop composer using bundled whisper.cpp, with audio transcribed on the owner's device ([ADR 0024](architecture-decision-record/0024-speech-is-transcribed-on-the-owners-device-with-whisper-cpp.md)).
- **[computer-use](capabilities/computer-use/specifications.md)**: Chronicler and threads seeing and operating the host's own desktop through Outlore's `computer_*` tools, with a question per app and another for a really sensitive action, a host-wide lock, a refusal on a locked screen, and a view-only screenshot of the host for a paired device (drafted, not built; [0021](architecture-decision-record/0021-computer-use-in-the-host-behind-computer-tools.md)).
- **[app-updates](capabilities/app-updates/specifications.md)**: the installed desktop app finds a newer release, downloads it, and replaces itself when the owner says so, with a switch to turn checking off.

See also the [requirements](requirements.md) and the [glossary](glossary.md).
