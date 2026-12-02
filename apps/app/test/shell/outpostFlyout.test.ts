import type { MissionId, MissionSummary, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  type FlyoutTarget,
  flyoutMissionsOf,
  flyoutTitleOf,
  isSameFlyoutTarget,
} from "../../src/shell/realmSidebar/flyoutRules";

const zeroTokens = { cacheCreation: 0, cacheRead: 0, input: 0, output: 0 };
const core = "core" as WorkspaceId;
const outpost: FlyoutTarget = { id: core, kind: "outpost" };

const quest = (
  id: string,
  lastActivityAt: number,
  place: { readonly outpostId: WorkspaceId | null; readonly isRitual?: boolean },
): MissionSummary => ({
  budget: { limits: { cost: null, tokens: null }, spent: { cost: 0, tokens: 0 } },
  consumption: { earlierTurns: 0, estimated: 0, reported: 0, tokens: zeroTokens, turns: 1, unpricedTurns: 0 },
  harness: "claude",
  id: id as MissionId,
  isEmpty: false,
  isTitleByUser: true,
  lastActivityAt,
  lastExchange: { owner: null, reply: null },
  model: "default",
  prompt: null,
  ritual: place.isRitual === true ? ({ id: `r-${id}` } as unknown as NonNullable<MissionSummary["ritual"]>) : null,
  runningCount: 0,
  state: "Resting",
  threadCount: 1,
  title: id,
  topThreadId: `top-${id}` as ThreadId,
  usage: zeroTokens,
  workspaceId: place.outpostId,
  workspaceName: place.outpostId === null ? null : "Core",
});

const missions = [
  quest("old", 10, { outpostId: core }),
  quest("new", 30, { outpostId: core }),
  quest("loose", 20, { outpostId: null }),
  quest("nightly", 40, { isRitual: true, outpostId: core }),
  quest("elsewhere", 50, { outpostId: "docs" as WorkspaceId }),
];

describe("choosing what an Outpost flyout lists", () => {
  it("lists the quests and Rituals of the Outpost, the most recently active first", () => {
    expect(flyoutMissionsOf(missions, outpost).items.map((mission) => mission.id)).toEqual(["nightly", "new", "old"]);
  });

  it("lists the Borderlands quests, which are in no Outpost and are no Rituals", () => {
    expect(flyoutMissionsOf(missions, { kind: "borderlands" }).items.map((mission) => mission.id)).toEqual(["loose"]);
  });

  it("lists the Rituals of every Outpost of the Realm", () => {
    expect(flyoutMissionsOf(missions, { kind: "rituals" }).items.map((mission) => mission.id)).toEqual(["nightly"]);
  });

  it("keeps the most recent ones when there are more than it has room for, and counts them all", () => {
    const shown = flyoutMissionsOf(missions, outpost, 2);
    expect(shown.items.map((mission) => mission.id)).toEqual(["nightly", "new"]);
    expect(shown.total).toBe(3);
  });
});

describe("telling flyouts apart", () => {
  it("takes two Outposts for the same flyout only when their identifiers are the same", () => {
    expect(isSameFlyoutTarget(outpost, { id: core, kind: "outpost" })).toBe(true);
    expect(isSameFlyoutTarget(outpost, { id: "docs" as WorkspaceId, kind: "outpost" })).toBe(false);
    expect(isSameFlyoutTarget({ kind: "rituals" }, { kind: "rituals" })).toBe(true);
    expect(isSameFlyoutTarget({ kind: "rituals" }, { kind: "borderlands" })).toBe(false);
    expect(isSameFlyoutTarget(outpost, null)).toBe(false);
  });

  it("names the flyout of the Borderlands, of the Rituals, and of an Outpost", () => {
    expect(flyoutTitleOf({ kind: "borderlands" }, [])).toBe("Borderlands");
    expect(flyoutTitleOf({ kind: "rituals" }, [])).toBe("Rituals");
    expect(flyoutTitleOf(outpost, [{ id: core, lastActivityAt: 0, name: "Core", pinnedAt: null }])).toBe("Core");
  });
});
