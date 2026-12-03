import type { MissionId, MissionSummary, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  type FlyoutHandlers,
  type FlyoutTarget,
  flyoutActionsOf,
  flyoutMissionsOf,
  flyoutTitleOf,
  isSameFlyoutTarget,
  seeAllLabelOf,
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
  it("lists the quests of the Outpost, the most recently active first, and leaves its Rituals to the Rituals flyout", () => {
    expect(flyoutMissionsOf(missions, outpost).items.map((mission) => mission.id)).toEqual(["new", "old"]);
  });

  it("lists the Borderlands quests, which are in no Outpost and are no Rituals", () => {
    expect(flyoutMissionsOf(missions, { kind: "borderlands" }).items.map((mission) => mission.id)).toEqual(["loose"]);
  });

  it("lists the Rituals of every Outpost of the Realm", () => {
    expect(flyoutMissionsOf(missions, { kind: "rituals" }).items.map((mission) => mission.id)).toEqual(["nightly"]);
  });

  it("keeps the most recent ones when there are more than it has room for, and counts them all", () => {
    const shown = flyoutMissionsOf(missions, outpost, 1);
    expect(shown.items.map((mission) => mission.id)).toEqual(["new"]);
    expect(shown.total).toBe(2);
  });

  it("counts every Ritual of the Realm in the Rituals flyout, however many it shows", () => {
    const rituals = [1, 2, 3].map((at) => quest(`ritual-${at}`, at, { isRitual: true, outpostId: core }));
    const shown = flyoutMissionsOf(rituals, { kind: "rituals" }, 2);
    expect(shown.items.map((mission) => mission.id)).toEqual(["ritual-3", "ritual-2"]);
    expect(shown.total).toBe(3);
  });
});

describe("offering the rest of what a flyout cannot show", () => {
  it("offers to see all the Rituals only when some are left out", () => {
    expect(seeAllLabelOf(11, 8)).toBe("See all 11 Rituals");
    expect(seeAllLabelOf(8, 8)).toBeNull();
    expect(seeAllLabelOf(0, 0)).toBeNull();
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

const dispatchedBy = (target: FlyoutTarget, isPinned = false) => {
  const dispatched: string[] = [];
  const handlers: FlyoutHandlers = {
    onNewQuestInBorderlands: () => dispatched.push("quest in the Borderlands"),
    onNewQuestInOutpost: (id) => dispatched.push(`quest in ${id}`),
    onNewRitualInOutpost: (id) => dispatched.push(`Ritual in ${id}`),
    onOpenBorderlands: () => dispatched.push("Borderlands channel"),
    onOpenChannel: (id) => dispatched.push(`channel of ${id}`),
    onPinOutpost: (id, isPinning) => dispatched.push(`${isPinning ? "pin" : "unpin"} ${id}`),
    onSeeRituals: () => dispatched.push("Rituals in the Workshop"),
  };
  const actions = flyoutActionsOf(target, handlers, isPinned);
  const offered = Object.entries(actions).flatMap(([name, run]) => (run === undefined ? [] : [{ name, run }]));
  for (const action of offered) action.run();
  return { dispatched, offered: offered.map((action) => action.name) };
};

describe("acting from a flyout", () => {
  it("sends an Outpost flyout's actions to that Outpost", () => {
    expect(dispatchedBy(outpost).dispatched).toEqual([
      "quest in core",
      "Ritual in core",
      "channel of core",
      "pin core",
    ]);
    expect(dispatchedBy(outpost, true).dispatched).toContain("unpin core");
  });

  it("sends the Borderlands flyout's actions to the Borderlands", () => {
    expect(dispatchedBy({ kind: "borderlands" }).dispatched).toEqual([
      "quest in the Borderlands",
      "Borderlands channel",
    ]);
  });

  it("offers only the way to the Realm's Rituals in the Workshop from the Rituals flyout", () => {
    expect(dispatchedBy({ kind: "rituals" })).toEqual({
      dispatched: ["Rituals in the Workshop"],
      offered: ["onSeeAll"],
    });
  });
});
