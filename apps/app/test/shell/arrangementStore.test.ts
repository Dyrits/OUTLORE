import { describe, expect, it } from "vitest";
import {
  type Arrangement,
  leafOf,
  listRecentQuestIds,
  loadArrangement,
  markArrangementOpened,
  paneIdsOf,
  saveArrangement,
} from "../../src/shell/arrangement";
import { countAxisSpan, openPane, splitDown } from "../../src/shell/arrangement/arrangement";
import {
  arrangementStorageKey,
  createMemoryArrangementStorage,
  maxRecordsPerHost,
  removeArrangement,
} from "../../src/shell/arrangement/arrangementStore";

const expectPresent = <Value>(value: Value | null): Value => {
  expect(value).not.toBeNull();
  if (value === null) throw new Error("Expected a saved arrangement");
  return value;
};

describe("persisting quest arrangements per host and quest", () => {
  it("saves and reloads arrangements, recency, and explicitly folded panes independently per host and quest", () => {
    const storage = createMemoryArrangementStorage();
    let alphaTree: Arrangement = leafOf("quest-alpha");
    alphaTree = openPane(alphaTree, "quest-alpha", "errand-1");
    alphaTree = splitDown(alphaTree, "errand-1", "errand-2");

    const betaTree = openPane(leafOf("quest-beta"), "quest-beta", "errand-b1");

    saveArrangement(
      "host-a",
      "quest-alpha",
      { arrangement: alphaTree, folded: ["errand-2"], recency: ["quest-alpha", "errand-1", "errand-2"] },
      storage,
      1_000,
    );
    saveArrangement(
      "host-b",
      "quest-alpha",
      { arrangement: betaTree, folded: [], recency: ["quest-beta", "errand-b1"] },
      storage,
      2_000,
    );

    const loadedA = expectPresent(loadArrangement("host-a", "quest-alpha", null, storage));
    const loadedB = expectPresent(loadArrangement("host-b", "quest-alpha", null, storage));

    expect(loadedA.arrangement).toEqual(alphaTree);
    expect(loadedA.folded).toEqual(["errand-2"]);
    expect(loadedA.recency).toEqual(["quest-alpha", "errand-1", "errand-2"]);
    expect(loadedA.updatedAt).toBe(1_000);
    expect(loadedA.openedAt).toBe(1_000);

    expect(loadedB.arrangement).toEqual(betaTree);
    expect(loadedB.folded).toEqual([]);
    expect(loadedB.recency).toEqual(["quest-beta", "errand-b1"]);
    expect(loadedB.updatedAt).toBe(2_000);
  });

  it("prunes deleted errands on load while keeping the surviving shape and unfolds if only folded panes remain", () => {
    const storage = createMemoryArrangementStorage();
    let tree: Arrangement = leafOf("quest-1");
    tree = openPane(tree, "quest-1", "errand-deleted");
    tree = openPane(tree, "errand-deleted", "errand-live-top");
    tree = splitDown(tree, "errand-live-top", "errand-live-bottom");

    saveArrangement(
      "host-local",
      "quest-1",
      {
        arrangement: tree,
        folded: ["errand-live-bottom"],
        recency: ["quest-1", "errand-deleted", "errand-live-top", "errand-live-bottom"],
      },
      storage,
      5_000,
    );

    // Unknown/loading list (null) drops nothing.
    const unpruned = expectPresent(loadArrangement("host-local", "quest-1", null, storage));
    expect(paneIdsOf(unpruned.arrangement)).toHaveLength(4);

    const loaded = expectPresent(
      loadArrangement("host-local", "quest-1", ["quest-1", "errand-live-top", "errand-live-bottom"], storage),
    );
    expect(paneIdsOf(loaded.arrangement)).toEqual(["quest-1", "errand-live-top", "errand-live-bottom"]);
    expect(countAxisSpan(loaded.arrangement, "horizontal")).toBe(2);
    expect(countAxisSpan(loaded.arrangement, "vertical")).toBe(2);
    expect(loaded.folded).toEqual(["errand-live-bottom"]);
    expect(loaded.recency).toEqual(["quest-1", "errand-live-top", "errand-live-bottom"]);

    // Pruning away every un-folded pane unfolds the survivor so the screen is never blank.
    const onlyFoldedLeft = expectPresent(loadArrangement("host-local", "quest-1", ["errand-live-bottom"], storage));
    expect(onlyFoldedLeft.folded).toEqual([]);

    const emptied = loadArrangement("host-local", "quest-1", ["non-existent"], storage);
    expect(emptied).toBeNull();
  });

  it("tracks openedAt separately from updatedAt and orders recent quests by openedAt descending", () => {
    const storage = createMemoryArrangementStorage();
    const alpha = openPane(leafOf("quest-alpha"), "quest-alpha", "errand-1");

    saveArrangement(
      "host-local",
      "quest-alpha",
      { arrangement: alpha, folded: ["errand-1"], recency: ["quest-alpha", "errand-1"] },
      storage,
      100,
    );
    saveArrangement(
      "host-local",
      "quest-beta",
      { arrangement: leafOf("quest-beta"), folded: [], recency: ["quest-beta"] },
      storage,
      300,
    );
    saveArrangement(
      "host-other",
      "quest-other",
      { arrangement: leafOf("quest-other"), folded: [], recency: ["quest-other"] },
      storage,
      999,
    );

    expect(listRecentQuestIds("host-local", storage)).toEqual(["quest-beta", "quest-alpha"]);

    // Reopening quest-alpha updates openedAt without losing its saved layout or changing updatedAt.
    markArrangementOpened(
      "host-local",
      "quest-alpha",
      { arrangement: leafOf("quest-alpha"), folded: [], recency: [] },
      storage,
      500,
    );
    expect(listRecentQuestIds("host-local", storage)).toEqual(["quest-alpha", "quest-beta"]);

    const reopened = expectPresent(loadArrangement("host-local", "quest-alpha", null, storage));
    expect(reopened.arrangement).toEqual(alpha);
    expect(reopened.folded).toEqual(["errand-1"]);
    expect(reopened.updatedAt).toBe(100);
    expect(reopened.openedAt).toBe(500);

    // Editing layout updates updatedAt while preserving openedAt.
    saveArrangement(
      "host-local",
      "quest-alpha",
      { arrangement: alpha, folded: [], recency: ["quest-alpha", "errand-1"] },
      storage,
      700,
    );
    const edited = expectPresent(loadArrangement("host-local", "quest-alpha", null, storage));
    expect(edited.updatedAt).toBe(700);
    expect(edited.openedAt).toBe(500);

    removeArrangement("host-local", "quest-beta", storage);
    expect(listRecentQuestIds("host-local", storage)).toEqual(["quest-alpha"]);
    expect(loadArrangement("host-local", "quest-beta", null, storage)).toBeNull();
  });

  it("keeps the most recently opened records of a host and the ones just written, up to the bound", () => {
    const storage = createMemoryArrangementStorage();
    for (let index = 0; index < maxRecordsPerHost + 5; index += 1) {
      markArrangementOpened(
        "host-local",
        `quest-${index}`,
        { arrangement: leafOf(`quest-${index}`), folded: [], recency: [] },
        storage,
        1000 + index,
      );
    }
    markArrangementOpened(
      "host-other",
      "quest-other",
      { arrangement: leafOf("quest-other"), folded: [], recency: [] },
      storage,
      1,
    );
    const recent = listRecentQuestIds("host-local", storage);
    expect(recent).toHaveLength(maxRecordsPerHost);
    expect(recent[0]).toBe(`quest-${maxRecordsPerHost + 4}`);
    expect(recent).not.toContain("quest-0");
    expect(listRecentQuestIds("host-other", storage)).toEqual(["quest-other"]);
  });

  it("reads pre-CHG-0882 records that lack folded and openedAt fields", () => {
    const storage = createMemoryArrangementStorage();
    storage.setItem(
      arrangementStorageKey,
      JSON.stringify({
        hosts: {
          "host-local": {
            "quest-old": {
              arrangement: leafOf("quest-old"),
              recency: ["quest-old"],
              updatedAt: 420,
            },
          },
        },
        version: 1,
      }),
    );

    const loaded = expectPresent(loadArrangement("host-local", "quest-old", null, storage));
    expect(loaded.folded).toEqual([]);
    expect(loaded.openedAt).toBe(420);
    expect(loaded.updatedAt).toBe(420);
  });

  it("rejects stored trees past 4x2 or 8 panes or with duplicate pane ids", () => {
    const storage = createMemoryArrangementStorage();
    const fiveColumns: Arrangement = {
      _tag: "Split",
      axis: "horizontal",
      children: [leafOf("p1"), leafOf("p2"), leafOf("p3"), leafOf("p4"), leafOf("p5")],
      weights: [0.2, 0.2, 0.2, 0.2, 0.2],
    };
    const threeRows: Arrangement = {
      _tag: "Split",
      axis: "vertical",
      children: [leafOf("r1"), leafOf("r2"), leafOf("r3")],
      weights: [1, 1, 1],
    };
    const duplicateIds: Arrangement = {
      _tag: "Split",
      axis: "horizontal",
      children: [leafOf("same"), leafOf("same")],
      weights: [0.5, 0.5],
    };

    storage.setItem(
      arrangementStorageKey,
      JSON.stringify({
        hosts: {
          "host-local": {
            "bad-cols": { arrangement: fiveColumns, recency: [], updatedAt: 10 },
            "bad-dup": { arrangement: duplicateIds, recency: [], updatedAt: 10 },
            "bad-rows": { arrangement: threeRows, recency: [], updatedAt: 10 },
            "good-quest": { arrangement: leafOf("ok"), recency: ["ok"], updatedAt: 10 },
          },
        },
        version: 1,
      }),
    );

    expect(loadArrangement("host-local", "bad-cols", null, storage)).toBeNull();
    expect(loadArrangement("host-local", "bad-rows", null, storage)).toBeNull();
    expect(loadArrangement("host-local", "bad-dup", null, storage)).toBeNull();
    expect(loadArrangement("host-local", "good-quest", null, storage)?.arrangement).toEqual(leafOf("ok"));
  });

  it("never overwrites a record written by a newer store version even when its shape differs", () => {
    const storage = createMemoryArrangementStorage();
    const futurePayload = JSON.stringify({ quests: [{ id: "q1" }], version: 99 });
    storage.setItem(arrangementStorageKey, futurePayload);

    expect(loadArrangement("host-local", "q1", null, storage)).toBeNull();
    expect(listRecentQuestIds("host-local", storage)).toEqual([]);

    saveArrangement("host-local", "q1", { arrangement: leafOf("q1"), folded: [], recency: ["q1"] }, storage, 100);
    markArrangementOpened("host-local", "q1", { arrangement: leafOf("q1"), folded: [], recency: ["q1"] }, storage, 200);
    removeArrangement("host-local", "q1", storage);

    expect(storage.getItem(arrangementStorageKey)).toBe(futurePayload);
  });

  it("returns null and empty lists when stored JSON is corrupt or malformed", () => {
    const storage = createMemoryArrangementStorage();
    storage.setItem(arrangementStorageKey, "{not valid json");
    expect(loadArrangement("host-local", "quest-1", null, storage)).toBeNull();
    expect(listRecentQuestIds("host-local", storage)).toEqual([]);

    storage.setItem(
      arrangementStorageKey,
      JSON.stringify({ hosts: { "host-local": { "quest-1": { bad: true } } }, version: 1 }),
    );
    expect(loadArrangement("host-local", "quest-1", null, storage)).toBeNull();
  });

  it("decodes one stored text once for every reader, and again after a change", () => {
    const storage = createMemoryArrangementStorage();
    const panes = { arrangement: leafOf("quest"), folded: [], recency: ["quest"] };
    saveArrangement("host-local", "quest", panes, storage, 100);

    const first = loadArrangement("host-local", "quest", null, storage);
    expect(loadArrangement("host-local", "quest", null, storage)).toBe(first);

    saveArrangement("host-local", "quest", panes, storage, 200);
    expect(loadArrangement("host-local", "quest", null, storage)?.updatedAt).toBe(200);
  });
});
