---
status: proposed
---

# Desktop and web watch every paired host over a light link

Drafted 2026-12-04 for the 0.3.1-Experimental revision of [Realm workspaces](../capabilities/realm-workspaces/specifications.md) (CHG-0948), to be built with batch 5 of the [blueprint](../capabilities/realm-workspaces/blueprint.md).
Amends [0030](0030-a-realm-is-a-top-level-entity-of-its-host-and-todays-realm-becomes-an-outpost.md), which kept one live host link at a time.

The window still shows one selected host over its full link.
Beside it, the desktop and web apps hold one link to every other paired host that asks only to be watched: the host then sends no change, draft or terminal frames, only its Realm cards with how much each Realm needs the owner, when that differs.
The app keeps the counts in memory and the cards on the device, and no other content of that host.
A watch link is an ordinary paired-device link over the same encrypted channel, so it needs the same release on both sides and takes one of the room's client slots.
It stays on the relay, pings less often than a full link, retries more slowly, and closes while the window has been hidden for a while, because the relay's daily allowance is shared by every installation ([0016](0016-shared-relay-on-the-owners-free-cloudflare-account.md)).
The phone holds no watch link.

Considered: asking each host now and then with a short connection (rejected: each question costs a connection and a handshake, and the dot is late); a push from the host through the relay (rejected: the relay queues nothing and reads nothing); showing only the last cached state (rejected by the owner: an approval waiting on another computer must be seen).
Hard to reverse because hosts, the protocol and the relay's cost now assume several links from one device.
