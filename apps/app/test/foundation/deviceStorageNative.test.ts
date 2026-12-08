import { afterEach, describe, expect, it } from "vitest";
import * as webStore from "../../src/foundation/deviceStorage";
import * as phoneStore from "../../src/foundation/deviceStorage.native";
import { arrangementStorageKey, importArrangementRecents } from "../../src/shell/importArrangementRecents";
import { listRecentQuestIds } from "../../src/shell/outpostViews";
import { secureStoreStandIn } from "../fixtures/secureStoreStandIn";
import { createSplitPaneLayoutsText } from "../fixtures/splitPaneLayouts";

afterEach(() => {
  secureStoreStandIn.entries.clear();
  secureStoreStandIn.isRefusingWrites = false;
});

describe("keeping the app's records on the phone", () => {
  it("offers everything the browser's store does, so shared code can import it on both", () => {
    expect(Object.keys(phoneStore).sort()).toEqual(Object.keys(webStore).sort());
  });

  it("writes a record that reads back under the same key", () => {
    phoneStore.writeDeviceItem("outlore:example-1", "kept");
    expect(phoneStore.readDeviceItem("outlore:example-1")).toBe("kept");
  });

  it("throws on a write the secure store refuses, which the forgiving store swallows", () => {
    secureStoreStandIn.isRefusingWrites = true;
    expect(() => phoneStore.writeDeviceItem("outlore:example-1", "lost")).toThrow("Could not write");
    expect(() => phoneStore.deviceStorage.setItem("outlore:example-1", "lost")).not.toThrow();
  });
});

describe("importing the split panes' recent quests on the phone", () => {
  // The store the import asks for at app start, built from the phone's module.
  const importStorage = {
    ...phoneStore.deviceStorage,
    getItem: phoneStore.readDeviceItem,
    setItem: phoneStore.writeDeviceItem,
  };

  it("keeps the old record until the recent quests are written, then removes it", () => {
    const layouts = createSplitPaneLayoutsText([["local", [["quest-1", { openedAt: 1 }]]]]);
    phoneStore.writeDeviceItem(arrangementStorageKey, layouts);
    secureStoreStandIn.isRefusingWrites = true;
    importArrangementRecents(importStorage);
    expect(phoneStore.readDeviceItem(arrangementStorageKey)).not.toBeNull();

    secureStoreStandIn.isRefusingWrites = false;
    importArrangementRecents(importStorage);
    expect(listRecentQuestIds("local", importStorage)).toEqual(["quest-1"]);
    expect(phoneStore.readDeviceItem(arrangementStorageKey)).toBeNull();
  });
});
