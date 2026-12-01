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

## Agreed (owner, 2026-12-01)

1. **Outpost** names what is called a Realm today (a folder, a repository, or none, inside a Realm). Domain was rejected: too abstract, and it clashes with domains in the outline and in web addresses.
2. **Borderlands per Realm**: the quests of a Realm that belong to no Outpost. Quests need an explicit realm; today it is derived from the top thread's workspace.
3. **A Realm is an entity of its host** (a `realms` table in the host's `outlore.sqlite`, with name, Crest, and theme). Its host binding is the host it was created on. The device caches each Realm's card keyed by `(hostId, realmId)` so Crests of unreachable hosts still show. A Realm does not move between hosts.
4. **Rename in code first**: one mechanical batch turns `realm` into `outpost` (contracts, service, app), guided by the typecheck, before the new Realm exists. The `workspaces` table keeps its name. A host refuses a paired device of another release, so the renamed contracts need no wire compatibility.
5. **Splits**: an arbitrary tree of horizontal and vertical splits, at most 4 columns and 2 rows (8 panes) in any shape (the owner, 2026-12-01). A row keeps only the columns that fit at the minimum pane width (380 px today); the least recently used panes fold to notches. A Reply still opens to the right of its source. The layout is stored on the device, per Realm. Panes never mix Realms. A phone flattens the tree to a stack by recency. To be tried in the build.
6. **Crests come back**, reduced: a Realm's Crest is a fixed shield whose color derives from its hue, with an emblem. CHG-0452 removed the first system.

## Agreed, second part (owner, 2026-12-01; CHG-0823)

1. **Sidebar**: round two's proposals 8 and 10, "especially 10": search first, a Needs you and Running list, Outposts on one line with a flyout, Crests as a floating pill, and saved split layouts as the pins, each a mini-map. [Round three](../../art-direction/2026-12-01-realm-sidebar-options-3.html) mixes them.
2. It implies: no quest list at rest, Errands never in the sidebar, a layout is per Realm and per device with at most 4 columns and 2 rows, a layout row shows the worst state of its panes, and on a phone a layout opens as a sheet listing its panes.
3. **Look per Realm**, since the theme is per Realm ("it depends", the owner guessed per Realm).
4. **Default Realm** of the migration: named **Iskios**, holding every existing Outpost and quest of no Outpost.
5. **Alpha version**: `0.3.0-Alpha` (the owner's proposal, to confirm at the release).
6. **The Outposts line with many Outposts**: the first four by recent activity, then a "+N" that opens a searchable list; pinned Outposts first (the owner, 2026-12-01).

## Proposed, not yet agreed

1. **Theme**: a base palette (One, Slate, Iskios, Black & white) plus hue, intensity, emblem, Look and contrast, per Realm. State colors never take the tint. Layout (Islands, Flat) stays a device setting.
2. **Scopes**: a Realm scope for Lore between Outpost and global; a default Companion and presets per Realm; Connectors installed and connected per host and enabled per Realm; Rituals stay per Outpost with an aggregated view per Realm; Budgets per Realm later.
3. **Chronicle**: per Realm in the first build. Attention marks for other hosts' Realms need several live connections and are deferred.
4. **Unreachable host**: its Crest is dimmed with a mark, and opening it says the host is unreachable and offers a retry. Never a fallback to another host.
5. **Phone**: the bar's Realms tab becomes Outposts; the Crests go in the side menu's bottom row, with the current Crest in the header; Hosts move to the Workshop.
6. The migration's default Realm is agreed above (Iskios).

## Open decisions

1. **Layout lifecycle**: agreed (the owner, 2026-12-01): a layout belongs to **one** quest and its errands, never to several quests; it stays until the owner unpins it; archiving the quest hides its layouts and restoring it brings them back (to confirm: the hiding on archive was proposed, not discussed).
2. A technical check, not a decision for the owner: how the app represents the open panes today (the current code), since a layout must save that. Found so far: the device keeps only preferences in browser storage (the sidebar's width and hidden state, the Islands layout, the color scheme, pairing); the open pane chain was not found there, so it seems to follow the current selection. Not traced further; settle it when specifying how layouts are saved.
3. **Order of work**: one big iteration for the whole Alpha, specified and engineered later (the owner, 2026-12-01).

## Terms to carry into the glossary when this is built

**Realm** (redefined): a top-level workspace on one host, with Outposts, its own Borderlands, a Crest and a theme.
**Outpost**: a Realm's grouping of quests, tied to a folder or repository or to none (today's Realm).
**Crest**: a Realm's emblem on a shield, colored from its hue.
**Borderlands**: quests of a Realm that belong to no Outpost.
The glossary keeps today's meaning until the Alpha ships, because the app still says Realm for what becomes an Outpost.

## Migration sketch

1. Contracts: `Realm` (id, name, Crest, theme, order); `Outpost` (today's Realm, with a `realmId`).
2. SQLite: a `realms` table; `realm_id` on `workspaces` and on `missions` (so Borderlands quests have one) and on Realm-scoped lore rows; the default Realm backfills all existing rows.
3. Device: a cache of Realm cards keyed by `(hostId, realmId)`, and the split layout per Realm.
4. A new ADR replaces the placement rule of ADR 0015.
