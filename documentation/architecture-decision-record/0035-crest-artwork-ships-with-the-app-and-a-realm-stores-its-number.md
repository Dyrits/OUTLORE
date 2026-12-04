---
status: proposed
---

# Crest artwork ships with the app, and a Realm stores only its Crest's number

Drafted 2026-12-04 for the 0.3.1-Experimental revision of [Realm workspaces](../capabilities/realm-workspaces/specifications.md) (CHG-0933, CHG-0943), to be built with batch 4 of the [blueprint](../capabilities/realm-workspaces/blueprint.md).
Amends [0030](0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md) (a Crest was a hue and an emblem) and [0031](0031-the-theme-is-reactive-so-a-realm-switch-recolors-the-app-at-once.md) (a theme could be computed from the owner's controls).

A Realm's Crest is the number of one entry in the owner's set of 500, as its manifest numbers them.
The artwork is converted once by a script into generated modules of the app, so desktop, web and phone draw it with no request to a host, including the Crest of a host that is unreachable.
A number is never reused or renumbered; a number the app does not hold is drawn as the Realm's initial, so entries can be removed from the set later.
A Realm's theme is the name of one entry in the app's gallery.

The repository is public under Apache 2.0, so committing the generated modules publishes the artwork; the set carries no license or credit file, and the owner confirmed on 2026-12-04 that the whole set may be published (CHG-0954).

Considered: the host storing and serving the artwork (rejected: an unreachable host's Crest could not be drawn, and each device would fetch it over the relay); the PNG exports (rejected: about 54 MB); keeping the artwork out of the repository and fetching it at build time (rejected: a build from source would have no Crests, against [fully open source](../requirements.md)).
Hard to reverse because stored Realms refer to the set's numbers, and published artwork cannot be withdrawn from copies of the repository.
