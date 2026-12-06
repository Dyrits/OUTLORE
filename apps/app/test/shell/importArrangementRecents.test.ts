import { describe, expect, it } from "vitest";
import type { DeviceStorage } from "../../src/foundation/deviceStorage";
import {
  arrangementStorageKey,
  importArrangementRecents,
  paneWeightsStorageKey,
} from "../../src/shell/importArrangementRecents";
import {
  createMemoryViewStorage,
  listRecentQuestIds,
  loadOutpostView,
  type OutpostView,
  outpostViewsStorageKey,
  type Place,
  recordRecentQuest,
  saveOutpostView,
} from "../../src/shell/outpostViews";
import { createSplitPaneLayoutsText } from "../fixtures/splitPaneLayouts";

const outpostPlace: Place = { hostKey: "local", outpostId: "outpost-1", realmId: "iskios" };

const openView: OutpostView = {
  channelTab: "missives",
  errandByQuest: {},
  foldedColumns: ["channel"],
  isQuestPanelShown: true,
  lastPanel: "quest",
  questId: "quest-1",
  questTab: null,
};

type LocalStorageFake = {
  getItem: (key: string) => string | null;
  removeItem: (key: string) => void;
  setItem: (key: string, value: string) => void;
};

// A stand-in for the browser's local storage over given entries, which it changes in place.
const fakeLocalStorage = (entries: Map<string, string>): LocalStorageFake => ({
  getItem: (key) => entries.get(key) ?? null,
  removeItem: (key) => {
    entries.delete(key);
  },
  setItem: (key, value) => {
    entries.set(key, value);
  },
});

// Runs `run` with the stand-in as the device's own local storage, then puts back what was there.
const withLocalStorage = (fake: LocalStorageFake, run: () => void): void => {
  const before = Reflect.get(globalThis, "localStorage");
  Reflect.set(globalThis, "localStorage", fake);
  try {
    run();
  } finally {
    Reflect.set(globalThis, "localStorage", before);
  }
};

describe("carrying the split panes' saved layouts into the recently opened quests", () => {
  it("carries each host's quests over in the order they were opened, the latest first", () => {
    const storage = createMemoryViewStorage();
    storage.setItem(
      arrangementStorageKey,
      createSplitPaneLayoutsText([
        [
          "local",
          [
            ["quest-newest", { openedAt: 30 }],
            ["quest-oldest", { openedAt: 10, updatedAt: 50 }],
            ["quest-middle", { openedAt: 20 }],
          ],
        ],
        ["host-2", [["quest-other", { openedAt: 5 }]]],
      ]),
    );
    importArrangementRecents(storage);
    expect(listRecentQuestIds("local", storage)).toEqual(["quest-newest", "quest-middle", "quest-oldest"]);
    expect(listRecentQuestIds("host-2", storage)).toEqual(["quest-other"]);
  });

  it("lists quests opened at the same time in their stored order, as the split panes did", () => {
    const storage = createMemoryViewStorage();
    storage.setItem(
      arrangementStorageKey,
      createSplitPaneLayoutsText([
        [
          "local",
          [
            ["quest-first", { openedAt: 5 }],
            ["quest-second", { openedAt: 5 }],
            ["quest-third", { openedAt: 5 }],
          ],
        ],
      ]),
    );
    importArrangementRecents(storage);
    expect(listRecentQuestIds("local", storage)).toEqual(["quest-first", "quest-second", "quest-third"]);
  });

  it("leaves the views saved for an Outpost as they were", () => {
    const storage = createMemoryViewStorage();
    saveOutpostView(outpostPlace, openView, storage);
    storage.setItem(
      arrangementStorageKey,
      createSplitPaneLayoutsText([["local", [["quest-carried", { openedAt: 1 }]]]]),
    );
    importArrangementRecents(storage);
    expect(loadOutpostView(outpostPlace, storage)).toEqual(openView);
    expect(listRecentQuestIds("local", storage)).toEqual(["quest-carried"]);
  });
});

describe("removing what the split panes saved", () => {
  it("removes the saved layouts and the pane weights, and carries nothing over at a second start", () => {
    const storage = createMemoryViewStorage();
    storage.setItem(arrangementStorageKey, createSplitPaneLayoutsText([["local", [["quest-old", { openedAt: 1 }]]]]));
    storage.setItem(paneWeightsStorageKey, "[0.5, 0.5]");
    importArrangementRecents(storage);
    expect(storage.getItem(arrangementStorageKey)).toBeNull();
    expect(storage.getItem(paneWeightsStorageKey)).toBeNull();
    recordRecentQuest("local", "quest-today", storage);
    importArrangementRecents(storage);
    expect(listRecentQuestIds("local", storage)).toEqual(["quest-today", "quest-old"]);
  });

  it("removes the keys of a damaged record and carries nothing over", () => {
    const storage = createMemoryViewStorage();
    storage.setItem(arrangementStorageKey, "{not json");
    storage.setItem(paneWeightsStorageKey, "[0.5, 0.5]");
    importArrangementRecents(storage);
    expect(storage.getItem(arrangementStorageKey)).toBeNull();
    expect(storage.getItem(paneWeightsStorageKey)).toBeNull();
    expect(listRecentQuestIds("local", storage)).toEqual([]);
  });

  it("records nothing where no layouts are stored, and still removes the pane weights", () => {
    const storage = createMemoryViewStorage();
    storage.setItem(paneWeightsStorageKey, "[0.5, 0.5]");
    importArrangementRecents(storage);
    expect(storage.getItem(outpostViewsStorageKey)).toBeNull();
    expect(storage.getItem(paneWeightsStorageKey)).toBeNull();
  });
});

describe("a store that cannot be read", () => {
  it("keeps the saved layouts and the pane weights for the next start", () => {
    const storage = createMemoryViewStorage();
    const text = createSplitPaneLayoutsText([["local", [["quest-kept", { openedAt: 1 }]]]]);
    storage.setItem(arrangementStorageKey, text);
    storage.setItem(paneWeightsStorageKey, "[0.5, 0.5]");
    const refusing: DeviceStorage = {
      ...storage,
      getItem: (): string | null => {
        throw new Error("refused");
      },
    };
    importArrangementRecents(refusing);
    expect(storage.getItem(arrangementStorageKey)).toBe(text);
    expect(storage.getItem(paneWeightsStorageKey)).toBe("[0.5, 0.5]");
    expect(listRecentQuestIds("local", storage)).toEqual([]);
  });

  it("removes nothing through the device's own store while its read is refused", () => {
    const removed: Array<string> = [];
    withLocalStorage(
      {
        getItem: (): string | null => {
          throw new Error("refused");
        },
        removeItem: (key) => {
          removed.push(key);
        },
        setItem: () => {},
      },
      () => importArrangementRecents(),
    );
    expect(removed).toEqual([]);
  });
});

describe("the device's own store at app start", () => {
  it("carries the quests over and leaves only the Outpost views' record", () => {
    const entries = new Map<string, string>([
      [
        arrangementStorageKey,
        createSplitPaneLayoutsText([
          [
            "local",
            [
              ["quest-old", { openedAt: 1 }],
              ["quest-new", { openedAt: 2 }],
            ],
          ],
        ]),
      ],
      [paneWeightsStorageKey, "[0.5, 0.5]"],
    ]);
    withLocalStorage(fakeLocalStorage(entries), () => {
      importArrangementRecents();
      expect([...entries.keys()]).toEqual([outpostViewsStorageKey]);
      expect(listRecentQuestIds("local")).toEqual(["quest-new", "quest-old"]);
    });
  });

  it("retains the legacy keys when writing the imported recent quests fails", () => {
    const base = createMemoryViewStorage();
    const record = createSplitPaneLayoutsText([["local", [["quest-old", { openedAt: 1 }]]]]);
    base.setItem(arrangementStorageKey, record);
    base.setItem(paneWeightsStorageKey, "[0.5, 0.5]");
    const failingWrite = {
      ...base,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    importArrangementRecents(failingWrite);
    expect(base.getItem(arrangementStorageKey)).toBe(record);
    expect(base.getItem(paneWeightsStorageKey)).toBe("[0.5, 0.5]");
  });

  it("merges legacy history behind newer recents on retry without reordering newer activity", () => {
    const storage = createMemoryViewStorage();
    recordRecentQuest("local", "quest-today", storage);
    storage.setItem(
      arrangementStorageKey,
      createSplitPaneLayoutsText([
        [
          "local",
          [
            ["quest-older", { openedAt: 1 }],
            ["quest-newer-legacy", { openedAt: 2 }],
            ["quest-today", { openedAt: 0 }],
          ],
        ],
      ]),
    );
    importArrangementRecents(storage);
    expect(listRecentQuestIds("local", storage)).toEqual(["quest-today", "quest-newer-legacy", "quest-older"]);
    expect(storage.getItem(arrangementStorageKey)).toBeNull();
  });
});
