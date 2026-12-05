import { describe, expect, it } from "vitest";
import { homeChannelOf, readLastOutpost, rememberLastOutpost } from "../../src/shell/lastOutpost";
import { createMemoryViewStorage } from "../../src/shell/outpostViews";

const hostRealm = { hostKey: "local", realmId: "iskios" };

describe("remembering the last Outpost", () => {
  it("reads nothing while no Outpost is remembered", () => {
    expect(readLastOutpost(hostRealm, createMemoryViewStorage())).toBeNull();
  });

  it("remembers the Outpost the columns stand on, replacing the earlier one", () => {
    const storage = createMemoryViewStorage();
    rememberLastOutpost(hostRealm, { id: "outpost-a", name: "Outpost A" }, storage);
    rememberLastOutpost(hostRealm, { id: "outpost-b", name: "Outpost B" }, storage);
    expect(readLastOutpost(hostRealm, storage)).toEqual({ id: "outpost-b", name: "Outpost B" });
  });

  it("keeps each host and Realm's last Outpost apart", () => {
    const storage = createMemoryViewStorage();
    rememberLastOutpost(hostRealm, { id: "outpost-a", name: "Outpost A" }, storage);
    rememberLastOutpost({ hostKey: "local", realmId: "pro" }, { id: "outpost-b", name: "Outpost B" }, storage);
    rememberLastOutpost({ hostKey: "other-host", realmId: "iskios" }, { id: "outpost-c", name: "Outpost C" }, storage);
    expect(readLastOutpost(hostRealm, storage)).toEqual({ id: "outpost-a", name: "Outpost A" });
    expect(readLastOutpost({ hostKey: "local", realmId: "pro" }, storage)).toEqual({
      id: "outpost-b",
      name: "Outpost B",
    });
    expect(readLastOutpost({ hostKey: "other-host", realmId: "iskios" }, storage)).toEqual({
      id: "outpost-c",
      name: "Outpost C",
    });
  });

  it("remembers the Borderlands as the channel of no Outpost", () => {
    const storage = createMemoryViewStorage();
    rememberLastOutpost(hostRealm, { id: null, name: "Borderlands" }, storage);
    expect(readLastOutpost(hostRealm, storage)).toEqual({ id: null, name: "Borderlands" });
  });

  it("drops an entry that does not decode, keeping the others", () => {
    const storage = createMemoryViewStorage();
    rememberLastOutpost(hostRealm, { id: "outpost-a", name: "Outpost A" }, storage);
    const held = JSON.parse(String(storage.getItem("outlore:last-outpost-1"))) as unknown[];
    storage.setItem("outlore:last-outpost-1", JSON.stringify(["garbage", ...held]));
    expect(readLastOutpost(hostRealm, storage)).toEqual({ id: "outpost-a", name: "Outpost A" });
  });
});

describe("a store that refuses to be read", () => {
  it("writes nothing over the entries it may hold, and reads nothing from them", () => {
    const storage = createMemoryViewStorage();
    rememberLastOutpost(hostRealm, { id: "outpost-a", name: "Outpost A" }, storage);
    const refusing = {
      ...storage,
      getItem: (): string | null => {
        throw new Error("refused");
      },
    };
    expect(readLastOutpost(hostRealm, refusing)).toBeNull();
    rememberLastOutpost({ hostKey: "other-host", realmId: "iskios" }, { id: "outpost-b", name: "Outpost B" }, refusing);
    expect(readLastOutpost(hostRealm, storage)).toEqual({ id: "outpost-a", name: "Outpost A" });
    expect(readLastOutpost({ hostKey: "other-host", realmId: "iskios" }, storage)).toBeNull();
  });

  it("writes nothing through the device's own store when its read is refused", () => {
    const before = Reflect.get(globalThis, "localStorage");
    const writes: Array<string> = [];
    Reflect.set(globalThis, "localStorage", {
      getItem: () => {
        throw new Error("refused");
      },
      removeItem: () => {},
      setItem: (key: string, value: string) => {
        writes.push(`${key}=${value}`);
      },
    });
    try {
      rememberLastOutpost(hostRealm, { id: "outpost-a", name: "Outpost A" });
      expect(readLastOutpost(hostRealm)).toBeNull();
    } finally {
      Reflect.set(globalThis, "localStorage", before);
    }
    expect(writes).toEqual([]);
  });
});

describe("the channel the wide window's Home stands on", () => {
  it("stands on the Borderlands at a first start", () => {
    expect(homeChannelOf(null, null)).toEqual({ id: null, name: "Borderlands" });
    expect(homeChannelOf({ id: null, name: "Borderlands" }, [{ id: "outpost-a", name: "Outpost A" }])).toEqual({
      id: null,
      name: "Borderlands",
    });
  });

  it("stands on the remembered Outpost, with the name the listing gives", () => {
    const remembered = { id: "outpost-a", name: "An old name" };
    expect(homeChannelOf(remembered, [{ id: "outpost-a", name: "Outpost A" }])).toEqual({
      id: "outpost-a",
      name: "Outpost A",
    });
  });

  it("keeps the remembered name while the listing still loads", () => {
    expect(homeChannelOf({ id: "outpost-a", name: "Outpost A" }, null)).toEqual({
      id: "outpost-a",
      name: "Outpost A",
    });
  });

  it("stands on the Borderlands when the listing no longer holds the Outpost", () => {
    expect(homeChannelOf({ id: "outpost-a", name: "Outpost A" }, [{ id: "outpost-b", name: "Outpost B" }])).toEqual({
      id: null,
      name: "Borderlands",
    });
  });
});
