# Realm workspaces: draft

Open items only, from a brainstorm with the owner (2026-12-01).
The agreed parts became the [specifications](specifications.md), which CHG-0870 to CHG-0906 built; this file keeps the open items and proposals only.
The owner agreed the direction below on 2026-12-01; one more Pre-Alpha release shipped first, and this work is the Alpha.
Mockups: [sidebar options, round one](../../art-direction/2026-12-01-realm-sidebar-options.html) and [ten more proposals, round two](../../art-direction/2026-12-01-realm-sidebar-options-2.html), made after the owner found round one's big pin tiles too large, and [round three, proposals 8 and 10 combined](../../art-direction/2026-12-01-realm-sidebar-options-3.html).
Related: [mission-tracking](../mission-tracking/specifications.md), [conversation-panes](../conversation-panes/specifications.md), [device-pairing](../device-pairing/specifications.md), [ADR 0015](../../architecture-decision-record/0015-realms-tied-or-not-and-one-borderlands.md), [Crest inspiration](../../inspirations.md#crest-crestbrowsercom-source).

## Problem and intended outcome

The sidebar nests Realm, quest and errand, a global host menu sits above everything, and four global themes give no sense of place.
The owner wants a browser-like workspace switcher: a **Realm** (`Personal`, `Pro`) is a top-level workspace with its own host, theme and Crest, and the old Realm becomes an **Outpost** inside it.
Target hierarchy: `Realm > Outpost > Quest > Errand`.

## Agreed

The agreed behavior is in the [specifications](specifications.md) (CHG-0863 to CHG-0868). Agreed in the thread and not repeated there:

1. **Rename in code first**, then the new Realm ([0030](../../architecture-decision-record/0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md)); `workspaces` keeps its name.
2. **Version**: `0.3.0-Experimental` (proposed as `0.3.0-Alpha`, renamed by the owner in CHG-0929).
3. **Order of work**: one big iteration for the whole Alpha, specified and engineered on 2026-12-01 and built in batches after the Pre-Alpha release (CHG-0870 to CHG-0906).
4. **Sidebar mockups**: [round one](../../art-direction/2026-12-01-realm-sidebar-options.html), [round two](../../art-direction/2026-12-01-realm-sidebar-options-2.html) and [round three](../../art-direction/2026-12-01-realm-sidebar-options-3.html); they still say "Layouts" for what is now an Arrangement.

## Open decisions

The [specification challenge](../../research/realm-ui-spec-challenge-2026-12-04.md)'s questions for the owner are settled (CHG-0947, CHG-0948); its remaining findings are for the design.
The items below were agreed; they are kept as the history of the revision, and the [specification](specifications.md) is the agreed text.

- **Three columns, agreed 2026-12-04 (CHG-0941)**: the channel, a quest panel and an errand panel, as in the specification; the two-column proposal (Q47, Q50) is dropped. Errands are read-only. Every subagent and background command stays visible if wanted.
- **Running indicator, agreed 2026-12-04 (CHG-0941)**: shown as reply lines under the message, as today, with background commands grouped in one line such as "3 automatic replies" that opens each read-only (a command with what it runs and its output where the harness gives it); the quest does not read as resting while anything runs. The owner also noted that the way a command is run from a message today is good and is kept.
- **Read-only errands**: agreed 2026-12-04 (CHG-0940): no message box, Stop kept, an errand's questions answered by its quest, and only what the owner alone can answer (approval, budget, a failure with no backup) shown, in the quest and the channel.
- **Adding a quest or a Ritual by hand**: agreed 2026-12-04 (CHG-0940): a "New quest" button at the head of the quest list and a "New Ritual" button at the head of the Rituals list, and "New quest" in Quick open. Errands are still made by asking.
- **The Outpost carries the requests, agreed 2026-12-04 (CHG-0942)**: approvals, questions, holds and failures show in the Outpost conversation and in the quest, one answer settling both, word for word; a quest's last message shows in the Outpost conversation (next item).
- **A quest's message to its Outpost, agreed 2026-12-04 (CHG-0944)**: the last message of each finished quest turn reaches the Outpost by itself, as a normal message from the AI with a small header naming the quest (mirror of the creation line, as in Claude Projects), switchable off per quest; it always answers the message that opened the quest, and a reply to a follow-up says which message it answers; it does not wake the Outpost's Companion, since it already reads as the AI's answer. Today's "Also send to <parent>" echoes the owner's message and is a different feature.
- **The Chronicle, agreed 2026-12-04 (CHG-0943)**: replaced on desktop and web by an Inbox listing what needs the owner across the Outposts; the phone keeps the Chronicle.
- **Expanding a panel, agreed 2026-12-04 (CHG-0942)**: it fills the window, as in 0.2.15-Pre-Alpha; the window management stays mostly as in Pre-Alpha.
- **Mockup**: [sidebar and panels](../../art-direction/2026-12-04-sidebar-and-panels.html), the wide window only; it predates the last agreements, and the specification wins where they differ.
- **Status view defaults, agreed 2026-12-04 (CHG-0945)**: every status shows except Archived, Fulfilled is folded, groups with nothing in them are not listed; each status can be shown or hidden.
- **Outpost rows, agreed 2026-12-04 (CHG-0942, CHG-0943)**: pinning, drag to reorder, and an arrow unfolding quests and errands as in Pre-Alpha, from which a quest is dragged to another Outpost.
- **Existing Realms' Crests, agreed 2026-12-04 (CHG-0943)**: none is carried over; the owner will purge the existing Realms, so no migration of a Crest is built.

## Later

- Themes that differ in style as well as color (a sketchboard look, for one), and controlled variations of a theme.
- Filtering the set of 500 Crests down.

## Technical notes

- Work with no errand (2026-12-04, from code): native subagents are disabled in the adapters; Claude Code reports its pending background tasks (`background_tasks_changed`, each with an id, a type and a description in the test stand-in), and Outlore uses only their count, to keep the process alive ([probe](../../verification/2026-11-20-background-wake-turns.md)). Other harnesses are not probed.
- The owner asks (2026-12-03) that components take their style, not only their colors, from the theme, so that distinct styles can be added later.
- The Crest set (`gild-500-crests`, 2026-11-10) holds 500 SVG files (about 1.9 MB) with PNG exports and a manifest of name, family, symbol, shape, metal and color; it carries no license or credit file and is taken as the owner's own.
- **The open-panes state today** (checked in code, 2026-12-01): the pane row is a chain (`paneChain.ts`, `maxPanes = 3`), the navigation state lives in memory only (`Location` reducer, no URL), only pane widths are stored (one global array by depth under `outlore:pane-weights-2`), and folds, focus and the open errand are lost on restart. A per-quest tree needs a new device-side store; the phone flow (`narrowAppScreen.tsx`) does not use the chain.

## Terms in the glossary

Realm (redefined), Outpost, Crest, Arrangement, Pin and the Borderlands change are in the [glossary](../../glossary.md), marked with the release from which they hold.

## Migration sketch

1. Contracts: `Realm` (id, name, Crest, theme, order); `Outpost` (today's Realm, with a `realmId`).
2. SQLite: a `realms` table; `realm_id` on `workspaces` and on `missions` (so Borderlands quests have one) and on Realm-scoped lore rows; the default Realm backfills all existing rows.
3. Device: a cache of Realm cards keyed by `(hostId, realmId)`, and each quest's Arrangement.
4. A new ADR replaces the placement rule of ADR 0015.
