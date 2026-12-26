import { RitualId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { outpostLabelOf, outpostRowsOf, questGroupsOf, questStatusOf } from "../../src/shell/phoneListRules";
import { missionSummaryOf } from "../fixtures/missionSummary";

const forge = { id: WorkspaceId.make("forge"), name: "Forge" };
const atlas = { id: WorkspaceId.make("atlas"), name: "Atlas", pinnedAt: 5 };
const ritual = {
  id: RitualId.make("ritual"),
  isOn: true,
  lastRunAt: null,
  lastRunState: null,
  nextRunAt: null,
  originMissionId: null,
  schedule: { _tag: "Daily" as const, time: "07:00" },
};
const missions = [
  missionSummaryOf("rounding", "forge", { lastActivityAt: 30, state: "Attention", title: "Fix rounding" }),
  missionSummaryOf("release", "forge", { lastActivityAt: 40, state: "Underway", title: "Release 2.4" }),
  missionSummaryOf("notes", "atlas", { lastActivityAt: 20, state: "Fulfilled", title: "Release notes" }),
  missionSummaryOf("hosting", null, { lastActivityAt: 10, state: "Failed", title: "Hosting" }),
  missionSummaryOf("digest", "forge", { ritual, title: "Digest" }),
];
const titlesOf = (groups: ReturnType<typeof questGroupsOf>) =>
  groups.map((group) => [group.title, group.rows.map((row) => `${row.quest.title} | ${row.note}`)]);

describe("listing the phone's Outposts", () => {
  const rows = outpostRowsOf([forge, atlas], missions);

  it("lists the pinned ones first and the Borderlands last", () => {
    expect(rows.map((row) => [row.name, row.isPinned])).toEqual([
      ["Atlas", true],
      ["Forge", false],
      ["Borderlands", false],
    ]);
  });

  it("counts each one's quests without its Rituals, and says what needs the owner", () => {
    expect(rows.map((row) => row.note)).toEqual(["Pinned, 1 quest", "2 quests, 1 needs you", "1 quest, 1 needs you"]);
  });

  it("marks a row for what needs the owner and for what runs", () => {
    expect(rows.map((row) => row.marks)).toEqual([[], ["Attention", "Underway"], ["Attention"]]);
  });

  it("says aloud that something runs, which the row shows by a mark alone", () => {
    expect(rows.map(outpostLabelOf)).toEqual([
      "Atlas. Pinned, 1 quest",
      "Forge. 2 quests, 1 needs you, underway",
      "Borderlands. 1 quest, 1 needs you",
    ]);
  });
});

describe("grouping the phone's quests", () => {
  it("groups by status, what needs the owner first, latest first, each row naming its Outpost", () => {
    expect(titlesOf(questGroupsOf(missions, [forge, atlas], { grouping: "status", search: "" }))).toEqual([
      ["Needs you", ["Fix rounding | Forge", "Hosting | Borderlands"]],
      ["Underway", ["Release 2.4 | Forge"]],
      ["Fulfilled", ["Release notes | Atlas"]],
    ]);
  });

  it("groups by Outpost in the sidebar's order, each row naming its state", () => {
    expect(titlesOf(questGroupsOf(missions, [forge, atlas], { grouping: "outpost", search: "" }))).toEqual([
      ["Atlas", ["Release notes | Fulfilled"]],
      ["Forge", ["Release 2.4 | Underway", "Fix rounding | Attention"]],
      ["Borderlands", ["Hosting | Failed"]],
    ]);
  });

  it("keeps the quests whose title holds the search, whatever its case", () => {
    expect(titlesOf(questGroupsOf(missions, [forge, atlas], { grouping: "status", search: " release " }))).toEqual([
      ["Underway", ["Release 2.4 | Forge"]],
      ["Fulfilled", ["Release notes | Atlas"]],
    ]);
    expect(questGroupsOf(missions, [forge, atlas], { grouping: "status", search: "digest" })).toEqual([]);
  });

  it("counts a waiting quest as underway, and a fresh or stopped one as resting", () => {
    expect([questStatusOf("Waiting"), questStatusOf("Fresh"), questStatusOf("Stopped")]).toEqual([
      "underway",
      "resting",
      "resting",
    ]);
  });
});
