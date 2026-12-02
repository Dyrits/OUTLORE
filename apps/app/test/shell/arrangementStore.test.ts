import { describe, expect, it } from "vitest";
import {
  type Arrangement,
  arrangementStorageKey,
  countAxisSpan,
  createMemoryArrangementStorage,
  leafOf,
  listRecentQuestIds,
  loadArrangement,
  openPane,
  paneIdsOf,
  removeArrangement,
  saveArrangement,
  splitDown,
} from "../../src/shell/arrangement";

describe("persisting quest arrangements per host and quest", () => {
  it("saves and reloads arrangements independently per host and quest", () => {
    const storage = createMemoryArrangementStorage();
    let alphaTree: Arrangement = leafOf("quest-alpha");
    alphaTree = openPane(alphaTree, "quest-alpha", "errand-1");
    alphaTree = splitDown(alphaTree, "errand-1", "errand-2");

    const betaTree = openPane(leafOf("quest-beta"), "quest-beta", "errand-b1");

    saveArrangement("host-a", "quest-alpha", alphaTree, ["quest-alpha", "errand-1", "errand-2"], storage, 1_000);
    saveArrangement("host-b", "quest-alpha", betaTree, ["quest-beta", "errand-b1"], storage, 2_000);

    const loadedA = loadArrangement("host-a", "quest-alpha", null, storage);
    const loadedB = loadArrangement("host-b", "quest-alpha", null, storage);

    expect(loadedA?.arrangement).toEqual(alphaTree);
    expect(loadedA?.recency).toEqual(["quest-alpha", "errand-1", "errand-2"]);
    expect(loadedA?.updatedAt).toBe(1_000);

    expect(loadedB?.arrangement).toEqual(betaTree);
    expect(loadedB?.recency).toEqual(["quest-beta", "errand-b1"]);
    expect(loadedB?.updatedAt).toBe(2_000);
  });

  it("prunes deleted errands on load while keeping the surviving split shape intact", () => {
    const storage = createMemoryArrangementStorage();
    let tree: Arrangement = leafOf("quest-1");
    tree = openPane(tree, "quest-1", "errand-deleted");
    tree = openPane(tree, "errand-deleted", "errand-live-top");
    tree = splitDown(tree, "errand-live-top", "errand-live-bottom");

    saveArrangement(
      "host-local",
      "quest-1",
      tree,
      ["quest-1", "errand-deleted", "errand-live-top", "errand-live-bottom"],
      storage,
      5_000,
    );

    const loaded = loadArrangement(
      "host-local",
      "quest-1",
      ["quest-1", "errand-live-top", "errand-live-bottom"],
      storage,
    );

    expect(loaded).not.toBeNull();
    if (loaded !== null) {
      expect(paneIdsOf(loaded.arrangement)).toEqual(["quest-1", "errand-live-top", "errand-live-bottom"]);
      expect(countAxisSpan(loaded.arrangement, "horizontal")).toBe(2);
      expect(countAxisSpan(loaded.arrangement, "vertical")).toBe(2);
      expect(loaded.recency).toEqual(["quest-1", "errand-live-top", "errand-live-bottom"]);
    }

    const emptied = loadArrangement("host-local", "quest-1", ["non-existent"], storage);
    expect(emptied).toBeNull();
  });

  it("lists recent quest identifiers sorted by updatedAt descending and removes deleted entries", () => {
    const storage = createMemoryArrangementStorage();
    saveArrangement("host-local", "quest-old", leafOf("quest-old"), ["quest-old"], storage, 100);
    saveArrangement("host-local", "quest-new", leafOf("quest-new"), ["quest-new"], storage, 300);
    saveArrangement("host-local", "quest-mid", leafOf("quest-mid"), ["quest-mid"], storage, 200);
    saveArrangement("host-other", "quest-other", leafOf("quest-other"), ["quest-other"], storage, 999);

    expect(listRecentQuestIds("host-local", storage)).toEqual(["quest-new", "quest-mid", "quest-old"]);

    removeArrangement("host-local", "quest-mid", storage);
    expect(listRecentQuestIds("host-local", storage)).toEqual(["quest-new", "quest-old"]);
    expect(loadArrangement("host-local", "quest-mid", null, storage)).toBeNull();
  });

  it("returns null and empty lists when stored JSON is corrupt or uses an unknown schema", () => {
    const storage = createMemoryArrangementStorage();
    storage.setItem(arrangementStorageKey, "{not valid json");
    expect(loadArrangement("host-local", "quest-1", null, storage)).toBeNull();
    expect(listRecentQuestIds("host-local", storage)).toEqual([]);

    storage.setItem(
      arrangementStorageKey,
      JSON.stringify({ hosts: { "host-local": { "quest-1": { bad: true } } }, version: 1 }),
    );
    expect(loadArrangement("host-local", "quest-1", null, storage)).toBeNull();

    storage.setItem(arrangementStorageKey, JSON.stringify({ hosts: {}, version: 99 }));
    expect(loadArrangement("host-local", "quest-1", null, storage)).toBeNull();
  });
});
