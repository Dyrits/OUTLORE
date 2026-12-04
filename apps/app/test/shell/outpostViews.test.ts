import { describe, expect, it } from "vitest";
import {
  createMemoryViewStorage,
  defaultOutpostView,
  errandPanelStorageKey,
  listRecentQuestIds,
  loadOutpostView,
  maxRecentQuestsPerHost,
  type OutpostView,
  outpostViewsStorageKey,
  type Place,
  readErrandPanelOpen,
  recordRecentQuest,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../../src/shell/outpostViews";

const outpostPlace: Place = { hostKey: "local", outpostId: "outpost-1", realmId: "iskios" };

const openView: OutpostView = {
  channelTab: "missives",
  errandByQuest: { "quest-1": "errand-2" },
  foldedColumns: ["channel"],
  isQuestPanelShown: true,
  lastPanel: "errand",
  questId: "quest-1",
  questTab: "quest",
};

describe("the view an Outpost keeps on this device", () => {
  it("comes back as saved, with a folded channel and the errand panel last, from a fresh read of the same storage", () => {
    const storage = createMemoryViewStorage();
    saveOutpostView(outpostPlace, openView, storage);
    expect(loadOutpostView(outpostPlace, storage)).toEqual(openView);
  });

  it("keeps the second of two saves of one place, with no leftover entry for the first", () => {
    const storage = createMemoryViewStorage();
    saveOutpostView(outpostPlace, openView, storage);
    const reopened: OutpostView = { ...openView, channelTab: "quests", questId: "quest-2" };
    saveOutpostView(outpostPlace, reopened, storage);
    expect(loadOutpostView(outpostPlace, storage)).toEqual(reopened);
    const stored = JSON.parse(storage.getItem(outpostViewsStorageKey) ?? "{}");
    expect(stored.views).toHaveLength(1);
  });

  it("keeps two places' views and the recent quests in one record, all read back together", () => {
    const storage = createMemoryViewStorage();
    const secondPlace: Place = { hostKey: "local", outpostId: "outpost-2", realmId: "iskios" };
    const secondView: OutpostView = { ...openView, isQuestPanelShown: false, questId: "quest-3" };
    saveOutpostView(outpostPlace, openView, storage);
    saveOutpostView(secondPlace, secondView, storage);
    recordRecentQuest("local", "quest-9", storage);
    expect(loadOutpostView(outpostPlace, storage)).toEqual(openView);
    expect(loadOutpostView(secondPlace, storage)).toEqual(secondView);
    expect(listRecentQuestIds("local", storage)).toEqual(["quest-9"]);
  });

  it("opens with the default view for a place nothing was saved for", () => {
    expect(loadOutpostView(outpostPlace, createMemoryViewStorage())).toEqual({
      channelTab: null,
      errandByQuest: {},
      foldedColumns: [],
      isQuestPanelShown: true,
      lastPanel: "quest",
      questId: null,
      questTab: null,
    });
    expect(defaultOutpostView.questId).toBeNull();
  });

  it("loads the default when the stored view names another column in foldedColumns", () => {
    const storage = createMemoryViewStorage();
    const foreignView = { ...openView, foldedColumns: ["errand"] };
    storage.setItem(
      outpostViewsStorageKey,
      JSON.stringify({ recent: [], views: [{ place: outpostPlace, view: foreignView }] }),
    );
    expect(loadOutpostView(outpostPlace, storage)).toEqual(defaultOutpostView);
  });

  it("never shows one place's view to another Outpost, the Borderlands, another host or another Realm", () => {
    const storage = createMemoryViewStorage();
    saveOutpostView(outpostPlace, openView, storage);
    const borderlandsPlace: Place = { hostKey: "local", outpostId: null, realmId: "iskios" };
    const otherHostPlace: Place = { hostKey: "host-2", outpostId: "outpost-1", realmId: "iskios" };
    const otherRealmPlace: Place = { hostKey: "local", outpostId: "outpost-1", realmId: "pro" };
    expect(loadOutpostView(borderlandsPlace, storage)).toEqual(defaultOutpostView);
    expect(loadOutpostView(otherHostPlace, storage)).toEqual(defaultOutpostView);
    expect(loadOutpostView(otherRealmPlace, storage)).toEqual(defaultOutpostView);
    expect(loadOutpostView(outpostPlace, storage)).toEqual(openView);
  });

  it("loads the default from damaged text, and the next save replaces the damage", () => {
    const storage = createMemoryViewStorage();
    storage.setItem(outpostViewsStorageKey, "{not json");
    expect(loadOutpostView(outpostPlace, storage)).toEqual(defaultOutpostView);
    expect(listRecentQuestIds("local", storage)).toEqual([]);
    saveOutpostView(outpostPlace, openView, storage);
    expect(loadOutpostView(outpostPlace, storage)).toEqual(openView);
  });

  it("writes nothing over a store that refuses to be read", () => {
    const storage = createMemoryViewStorage();
    saveOutpostView(outpostPlace, openView, storage);
    const refusing = {
      ...storage,
      getItem: (): string | null => {
        throw new Error("refused");
      },
    };
    expect(loadOutpostView(outpostPlace, refusing)).toEqual(defaultOutpostView);
    saveOutpostView({ ...outpostPlace, outpostId: "outpost-2" }, openView, refusing);
    expect(loadOutpostView(outpostPlace, storage)).toEqual(openView);
    expect(loadOutpostView({ ...outpostPlace, outpostId: "outpost-2" }, storage)).toEqual(defaultOutpostView);
  });

  it("writes nothing through the device's own store when its read is refused", () => {
    // The default store reads with readDeviceItem, which lets a refusal through: a store that cannot say what it holds
    // is not an empty one, so a save must not replace whatever it may hold.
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
      saveOutpostView(outpostPlace, openView);
      recordRecentQuest("local", "quest-1");
    } finally {
      Reflect.set(globalThis, "localStorage", before);
    }
    expect(writes).toEqual([]);
  });
});

describe("the quests an Outpost recently opened on this device", () => {
  it("moves a reopened quest to the front without repeating it", () => {
    const storage = createMemoryViewStorage();
    recordRecentQuest("local", "quest-1", storage);
    recordRecentQuest("local", "quest-2", storage);
    recordRecentQuest("local", "quest-3", storage);
    recordRecentQuest("local", "quest-1", storage);
    expect(listRecentQuestIds("local", storage)).toEqual(["quest-1", "quest-3", "quest-2"]);
  });

  it("keeps at most 200 quests per host, dropping the one opened longest ago", () => {
    const storage = createMemoryViewStorage();
    for (let index = 0; index <= maxRecentQuestsPerHost; index += 1) {
      recordRecentQuest("local", `quest-${index}`, storage);
    }
    const recent = listRecentQuestIds("local", storage);
    expect(recent).toHaveLength(200);
    expect(recent[0]).toBe(`quest-${maxRecentQuestsPerHost}`);
    expect(recent).not.toContain("quest-0");
  });

  it("keeps each host's recent quests apart", () => {
    const storage = createMemoryViewStorage();
    recordRecentQuest("local", "quest-1", storage);
    expect(listRecentQuestIds("host-2", storage)).toEqual([]);
    expect(listRecentQuestIds("local", storage)).toEqual(["quest-1"]);
  });
});

describe("whether the errand panel is open on this device", () => {
  it("is closed until it is opened, and closes again when remembered closed", () => {
    const storage = createMemoryViewStorage();
    expect(readErrandPanelOpen(storage)).toBe(false);
    rememberErrandPanelOpen(true, storage);
    expect(readErrandPanelOpen(storage)).toBe(true);
    rememberErrandPanelOpen(false, storage);
    expect(readErrandPanelOpen(storage)).toBe(false);
  });

  it("reads damaged text as closed", () => {
    const storage = createMemoryViewStorage();
    storage.setItem(errandPanelStorageKey, "yes");
    expect(readErrandPanelOpen(storage)).toBe(false);
  });
});
