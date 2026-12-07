import { MissionId, type MissionSummary, RealmId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import type { DeviceStorage } from "../../src/foundation/deviceStorage";
import { movedOutpostIdsOf, outpostOrderOf, reorderedOutpostIdsOf } from "../../src/shell/realmSidebar/outpostOrder";
import {
  moveDestinationsOf,
  pendingQuestMoveOf,
  readOutpostFolds,
  saveOutpostFolds,
  toggledIdOf,
} from "../../src/shell/realmSidebar/outpostTreeRules";

const memoryStorage = (): DeviceStorage => {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
};

const idA = WorkspaceId.make("outpost-a");
const idB = WorkspaceId.make("outpost-b");
const idC = WorkspaceId.make("outpost-c");
const idD = WorkspaceId.make("outpost-d");

describe("ordering and reordering Outposts", () => {
  const outposts = [
    { id: idA, pinnedAt: null },
    { id: idB, pinnedAt: 200 },
    { id: idC, pinnedAt: null },
    { id: idD, pinnedAt: 100 },
  ];

  it("places pinned Outposts first while preserving the host's own order within each group", () => {
    expect(outpostOrderOf(outposts).map((outpost) => outpost.id)).toEqual([idB, idD, idA, idC]);
  });

  it("reorders only within the pinned group or within the unpinned group", () => {
    expect(reorderedOutpostIdsOf(outposts, idD, idB, "before")).toEqual([idD, idB, idA, idC]);
    expect(reorderedOutpostIdsOf(outposts, idA, idC, "after")).toEqual([idB, idD, idC, idA]);
    // Cross-group drag is refused.
    expect(reorderedOutpostIdsOf(outposts, idA, idB, "before")).toBeNull();
    expect(reorderedOutpostIdsOf(outposts, idB, idC, "after")).toBeNull();
  });

  it("moves an Outpost up or down within its group and stops at the group boundary", () => {
    expect(movedOutpostIdsOf(outposts, idD, "up")).toEqual([idD, idB, idA, idC]);
    expect(movedOutpostIdsOf(outposts, idB, "up")).toBeNull();
    expect(movedOutpostIdsOf(outposts, idD, "down")).toBeNull();
    expect(movedOutpostIdsOf(outposts, idA, "down")).toEqual([idB, idD, idC, idA]);
  });
});

describe("Outpost fold memory and move destinations", () => {
  it("starts folded by default and stores unfolded Outposts and quests per Realm", () => {
    const storage = memoryStorage();
    const realmA = RealmId.make("realm-a");
    const realmB = RealmId.make("realm-b");
    expect(readOutpostFolds(realmA, storage)).toEqual({ isBorderlandsOpen: false, openOutposts: [], openQuests: [] });
    saveOutpostFolds(realmA, { isBorderlandsOpen: true, openOutposts: [idA], openQuests: ["q1"] }, storage);
    expect(readOutpostFolds(realmA, storage)).toEqual({
      isBorderlandsOpen: true,
      openOutposts: [idA],
      openQuests: ["q1"],
    });
    expect(readOutpostFolds(realmB, storage)).toEqual({ isBorderlandsOpen: false, openOutposts: [], openQuests: [] });
    expect(toggledIdOf([idA], idA)).toEqual([]);
    expect(toggledIdOf([idA], idB)).toEqual([idA, idB]);
  });

  it("lists every other Outpost and the Borderlands as move destinations", () => {
    const list = [
      { id: idA, name: "Alpha" },
      { id: idB, name: "Beta" },
    ];
    expect(moveDestinationsOf(list, idA)).toEqual([
      { id: idB, name: "Beta" },
      { id: null, name: "Borderlands" },
    ]);
    expect(moveDestinationsOf(list, null)).toEqual([
      { id: idA, name: "Alpha" },
      { id: idB, name: "Beta" },
    ]);
  });

  it("builds a pending move when dropping a quest onto another Outpost or Borderlands, and ignores same-place drops", () => {
    const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
    const quest: MissionSummary = {
      budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
      consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
      harness: "claude",
      id: MissionId.make("m1"),
      isEmpty: false,
      isTitleByUser: true,
      lastActivityAt: 100,
      lastExchange: { owner: null, reply: null },
      model: "default",
      prompt: null,
      ritual: null,
      runningCount: 0,
      state: "Resting",
      threadCount: 1,
      title: "Ship sidebar",
      topThreadId: ThreadId.make("t1"),
      usage: zeroTokens,
      workspaceId: idA,
      workspaceName: "Alpha",
    };
    expect(pendingQuestMoveOf(quest, { id: idA, name: "Alpha" })).toBeNull();
    const toBeta = pendingQuestMoveOf(quest, { id: idB, name: "Beta" });
    expect(toBeta?.destination).toEqual({ id: idB, name: "Beta" });
    expect(toBeta?.confirmation.title).toContain("Move");
    const toBorderlands = pendingQuestMoveOf(quest, { id: null, name: "Borderlands" });
    expect(toBorderlands?.destination).toEqual({ id: null, name: "Borderlands" });
  });
});
