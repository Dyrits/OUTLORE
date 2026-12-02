import { type Realm, RealmId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { crestPillRealmsOf, realmCardOfKey } from "../../src/crest/crestPillRealms";
import type { ServiceClient } from "../../src/foundation/client";
import { secureKeyOf } from "../../src/foundation/deviceStorageKeys";
import {
  createMemoryCardStorage,
  mergeRealmCards,
  readCachedRealmCards,
  saveHostRealmCards,
} from "../../src/realms/realmCards";
import { appearanceAfterFailure, clientForHost } from "../../src/realms/realmStore";
import { hostEntriesOf } from "../../src/settings/hostEntries";
import { placementsOf } from "../../src/shell/questTree";
import { quickOpenKeyActionOf, trappedFocusIndex } from "../../src/shell/quickOpen/quickOpenKeys";

const realmOf = (id: string, name: string, position = 0): Realm => ({
  archivedAt: null,
  createdAt: 1_700_000_000_000,
  crest: { emblem: "compass", hue: 38 },
  defaultCompanion: null,
  id: RealmId.make(id),
  look: "System",
  name,
  position,
  presets: null,
  theme: { _tag: "Classic", name: "Iskios" },
});

describe("Realm cards of other hosts", () => {
  it("show normally, and dim only once a connection to their host has failed", () => {
    const storage = createMemoryCardStorage();
    saveHostRealmCards("host-b", "Work Mac", [realmOf("iskios", "Iskios")], storage);
    const cached = readCachedRealmCards(storage);
    const live = [realmOf("iskios", "Iskios")];
    const fresh = mergeRealmCards("host-a", "Home Mac", live, true, cached, new Set());
    expect(fresh.map((card) => `${card.hostId}:${card.isReachable}`)).toEqual(["host-a:true", "host-b:true"]);
    const failed = mergeRealmCards("host-a", "Home Mac", live, true, cached, new Set(["host-b"]));
    expect(failed.map((card) => `${card.hostId}:${card.isReachable}`)).toEqual(["host-a:true", "host-b:false"]);
  });

  it("are told apart from the same Realm of another host in the Crest pill", () => {
    const storage = createMemoryCardStorage();
    saveHostRealmCards("host-b", "Work Mac", [realmOf("iskios", "Iskios")], storage);
    const cards = mergeRealmCards(
      "host-a",
      "Home Mac",
      [realmOf("iskios", "Iskios")],
      true,
      readCachedRealmCards(storage),
      new Set(["host-b"]),
    );
    const pill = crestPillRealmsOf(cards);
    expect(new Set(pill.map((realm) => realm.key)).size).toBe(2);
    expect(pill.map((realm) => realm.isReachable)).toEqual([true, false]);
    const chosen = realmCardOfKey(cards, pill[1]?.key ?? "");
    expect(chosen?.hostId).toBe("host-b");
  });
});

describe("the Realms a client lists", () => {
  it("are taken only from a client connected to the chosen host", () => {
    const client = { hostId: "host-a" } as ServiceClient;
    expect(clientForHost(client, "host-a")).toBe(client);
    expect(clientForHost(client, "host-b")).toBe(null);
    expect(clientForHost({ hostId: null } as ServiceClient, null)).not.toBe(null);
  });
});

describe("a Realm appearance change that the host refuses", () => {
  it("goes back to the confirmed appearance, unless a newer change replaced it meanwhile", () => {
    const before = realmOf("forge", "Forge");
    const attempted = { ...before, look: "Dark" as const };
    expect(appearanceAfterFailure([attempted], before, attempted)).toEqual([before]);
    const newer = { ...before, look: "Light" as const };
    expect(appearanceAfterFailure([newer], before, attempted)).toEqual([newer]);
  });
});

describe("the sidebar of a Realm", () => {
  it("lists only that Realm's quests and Outposts", () => {
    const mission = (id: string, realmId: string | undefined) =>
      ({ id, lastActivityAt: 1, realmId, workspaceId: null }) as never;
    const outpost = (id: string, realmId: string | undefined) => ({ id, realmId }) as never;
    const placements = placementsOf(
      [mission("a", "forge"), mission("b", "iskios"), mission("c", undefined)],
      [outpost("w1", "forge"), outpost("w2", undefined)],
      RealmId.make("iskios"),
    );
    expect(placements.borderlands.map((quest) => quest.id)).toEqual(["b", "c"]);
    expect(placements.outposts.map((entry) => entry.workspace.id)).toEqual(["w2"]);
  });
});

describe("the hosts card", () => {
  it("does not claim that a paired host is reachable", () => {
    const entries = hostEntriesOf({
      computerName: "This computer",
      hasLocalComputer: true,
      hosts: [{ id: "host-b", name: "Work Mac" }],
    });
    expect(entries.map((entry) => entry.isReachable)).toEqual([true, undefined]);
  });
});

describe("keeping the device's Realm choices on a phone", () => {
  it("names each record with characters the phone's store accepts", () => {
    expect(secureKeyOf("outlore:realm-cards-1")).toBe("outlore.realm-cards-1");
  });
});

describe("Quick open's keys in the search field", () => {
  it("move, open, open in a split and close, and leave a composing key alone", () => {
    const key = (key: string, extra: Partial<{ ctrlKey: boolean; isComposing: boolean; metaKey: boolean }> = {}) =>
      quickOpenKeyActionOf({ ctrlKey: false, isComposing: false, key, metaKey: false, ...extra }, true);
    expect(key("ArrowDown")).toBe("next");
    expect(key("ArrowUp")).toBe("previous");
    expect(key("Escape")).toBe("close");
    expect(key("Enter")).toBe("open");
    expect(key("Enter", { metaKey: true })).toBe("openInSplit");
    expect(key("Enter", { isComposing: true })).toBe(null);
    expect(quickOpenKeyActionOf({ ctrlKey: true, isComposing: false, key: "Enter", metaKey: false }, false)).toBe(
      "open",
    );
  });

  it("keep Tab inside the window", () => {
    expect(trappedFocusIndex(2, 3, false)).toBe(0);
    expect(trappedFocusIndex(0, 3, true)).toBe(2);
    expect(trappedFocusIndex(1, 3, false)).toBe(null);
    expect(trappedFocusIndex(-1, 3, false)).toBe(0);
  });
});
