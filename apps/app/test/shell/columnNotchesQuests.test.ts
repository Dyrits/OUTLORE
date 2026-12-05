import { type MissionState, RitualId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { columnNotchesOf } from "../../src/shell/columns/columnNotches";
import { questStatesOf } from "../../src/shell/columns/questColumnRows";
import { missionSummaryOf } from "../fixtures/missionSummary";

// Which quests the notches' dots count (realm-workspaces, review fix A): the Outpost's own, as its list holds them.

const calm = missionSummaryOf("calm", "outpost-a");
const failedFar = missionSummaryOf("far", "outpost-b", { state: "Failed" });
const failedHere = missionSummaryOf("here", "outpost-a", { state: "Failed" });
const failedBorderland = missionSummaryOf("wild", null, { state: "Failed" });
const failedRitual = missionSummaryOf("dawn", "outpost-a", {
  ritual: {
    id: RitualId.make("ritual-dawn"),
    isOn: true,
    lastRunAt: null,
    lastRunState: null,
    nextRunAt: null,
    originMissionId: null,
    schedule: { _tag: "Daily", time: "07:00" },
  },
  state: "Failed",
});

const channelNotchesOf = (quests: ReadonlyArray<{ readonly state: MissionState }>) =>
  columnNotchesOf({
    away: [],
    errands: [],
    gap: 0,
    onErrandList: () => {},
    onNewQuest: () => {},
    onQuestList: () => {},
    onReveal: () => {},
    outpost: { id: "outpost-a", name: "Outpost A" },
    quest: null,
    quests,
    shown: ["channel"],
  })("channel");

describe("the states the notches' dots count", () => {
  it("takes the Outpost's own quests, not those of the other Outposts of the host", () => {
    expect(questStatesOf([calm, failedFar], "outpost-a")).toEqual([{ state: "Resting" }]);
    expect(questStatesOf([calm, failedFar, failedHere], "outpost-a")).toEqual([
      { state: "Resting" },
      { state: "Failed" },
    ]);
  });

  it("leaves Rituals out, and takes the Borderlands' quests for no Outpost", () => {
    expect(questStatesOf([calm, failedRitual], "outpost-a")).toEqual([{ state: "Resting" }]);
    expect(questStatesOf([calm, failedBorderland, failedFar], null)).toEqual([{ state: "Failed" }]);
  });

  it("shows no dot on the Quests notch while only another Outpost has a Failed quest", () => {
    const withOther = channelNotchesOf(questStatesOf([calm, failedFar], "outpost-a")).right;
    const quests = withOther.find((part) => part.title === "Quests");
    expect(quests?.state).not.toBe("Failed");
    const withOwn = channelNotchesOf(questStatesOf([calm, failedHere], "outpost-a")).right;
    expect(withOwn.find((part) => part.title === "Quests")?.state).toBe("Failed");
  });
});
