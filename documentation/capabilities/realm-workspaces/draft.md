# Realm workspaces: draft

Open items only, from a brainstorm with the owner (2026-12-01).
Nothing here is built, and nothing is a specification yet.
The owner agreed the direction below but asked for no implementation now: one more Pre-Alpha release ships first, and this work becomes the next release, the Alpha.
Mockups: [sidebar options, round one](../../art-direction/2026-12-01-realm-sidebar-options.html) and [ten more proposals, round two](../../art-direction/2026-12-01-realm-sidebar-options-2.html), made after the owner found round one's big pin tiles too large, and [round three, proposals 8 and 10 combined](../../art-direction/2026-12-01-realm-sidebar-options-3.html).
Related: [mission-tracking](../mission-tracking/specifications.md), [conversation-panes](../conversation-panes/specifications.md), [device-pairing](../device-pairing/specifications.md), [ADR 0015](../../architecture-decision-record/0015-realms-tied-or-not-and-one-borderlands.md), [Crest inspiration](../../inspirations.md#crest-crestbrowsercom-source).

## Problem and intended outcome

The sidebar nests Realm, quest and errand, a global host menu sits above everything, and four global themes give no sense of place.
The owner wants a browser-like workspace switcher: a **Realm** (`Personal`, `Pro`) is a top-level workspace with its own host, theme and Crest, and the old Realm becomes an **Outpost** inside it.
Target hierarchy: `Realm > Outpost > Quest > Errand`.

## Agreed

The agreed behavior is in the [specifications](specifications.md) (CHG-0823, CHG-0824). Agreed in the thread and not repeated there:

1. **Rename in code first**, then the new Realm ([0030](../../architecture-decision-record/0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md)); `workspaces` keeps its name.
2. **Alpha version**: `0.3.0-Alpha` (the owner's proposal, to confirm at the release).
3. **Order of work**: one big iteration for the whole Alpha, specified and engineered now, built after the next Pre-Alpha.
4. **Sidebar mockups**: [round one](../../art-direction/2026-12-01-realm-sidebar-options.html), [round two](../../art-direction/2026-12-01-realm-sidebar-options-2.html) and [round three](../../art-direction/2026-12-01-realm-sidebar-options-3.html); they still say "Layouts" for what is now an Arrangement.

## Proposed, not yet agreed

Nothing is proposed any more: the owner agreed the earlier proposals on 2026-12-01 (CHG-0825) and they are in the [specifications](specifications.md).

## Open decisions

1. **Deleting a Realm that holds content**: the owner agreed a warning with counts (CHG-0825); open is whether the content is erased or archived and restorable. Recommended: archive it, as Outposts are, and erase only on a second explicit step.
2. **How a pinned Arrangement is shown** when the quest has one pane (a quest alone): proposed, a plain quest row, not a mini-map.
3. **What a split tree restores** when a pane's errand was archived or deleted: proposed, the pane is dropped and the rest keeps its shape.
4. **The open-panes state today** (checked in code, 2026-12-01): the pane row is a chain (`paneChain.ts`, `maxPanes = 3`), the navigation state lives in memory only (`Location` reducer, no URL), only pane widths are stored (one global array by depth under `outlore:pane-weights-2`), and folds, focus and the open errand are lost on restart. A per-quest tree needs a new device-side store; the phone flow (`narrowAppScreen.tsx`) does not use the chain.

## Terms in the glossary

Realm (redefined), Outpost, Crest, Arrangement, Pin and the Borderlands change are in the [glossary](../../glossary.md), marked agreed and not built until 0.3.0-Alpha.

## Migration sketch

1. Contracts: `Realm` (id, name, Crest, theme, order); `Outpost` (today's Realm, with a `realmId`).
2. SQLite: a `realms` table; `realm_id` on `workspaces` and on `missions` (so Borderlands quests have one) and on Realm-scoped lore rows; the default Realm backfills all existing rows.
3. Device: a cache of Realm cards keyed by `(hostId, realmId)`, and each quest's Arrangement.
4. A new ADR replaces the placement rule of ADR 0015.
