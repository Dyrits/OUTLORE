---
status: proposed
---

# Each Realm's Borderlands has its own channel

Drafted 2026-12-04 for the 0.3.1-Experimental revision of [Realm workspaces](../capabilities/realm-workspaces/specifications.md) (CHG-0947 records the agreed default), to be built with batch 2 of the [blueprint](../capabilities/realm-workspaces/blueprint.md).
Amends [0030](0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md): 0030 gave each Realm its own Borderlands quests, while the Borderlands conversation stayed one per host (the channel key `borderlands`).

A channel is now keyed by an Outpost's id, or by `borderlands:<realmId>`.
Only the global Chronicler conversation stays the host's own, outside every Realm.
Migration `0086_realm_borderlands` renames the existing Borderlands channel to the key of the Realm it is filed under, so its history stays there whole; the origin message of a Borderlands quest of another Realm then moves to that Realm's channel, made when first needed.
A Realm's Borderlands channel is part of the Realm: it is archived, restored and erased with it, and a Realm whose channel holds a message is not deleted at once.
A channel's Companion is given only its own Realm's Outposts, quests and Rituals, and its tools reach only them; the global Chronicler keeps the whole host.

Considered: a Borderlands with no conversation, only a quest list (rejected: the owner agreed it behaves as an Outpost, CHG-0938); splitting the existing history between Realms message by message (rejected: the Companion's replies cannot be attributed to one Realm, and only origin messages carry a quest that says where they belong).
Hard to reverse because two Realms' histories diverge from the day of the migration.
