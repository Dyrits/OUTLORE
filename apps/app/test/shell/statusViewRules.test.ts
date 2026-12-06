import { MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { panelRowOfStatusRow, statusRowContextOf } from "../../src/shell/realmSidebar/statusViewRules";

describe("Status view row mapping", () => {
  it("names the Outpost for a quest and adds the quest title for an errand", () => {
    expect(statusRowContextOf({ isErrand: false, outpostName: "harbor", questTitle: "Ship release" })).toBe("harbor");
    expect(statusRowContextOf({ isErrand: false, outpostName: null, questTitle: "Ship release" })).toBe("Borderlands");
    expect(statusRowContextOf({ isErrand: true, outpostName: "harbor", questTitle: "Ship release" })).toBe(
      "harbor · Ship release",
    );
    expect(statusRowContextOf({ isErrand: true, outpostName: null, questTitle: "Ship release" })).toBe(
      "Borderlands · Ship release",
    );
  });

  it("maps a StatusRow into a PanelRow with clipped news and thread id", () => {
    const row = panelRowOfStatusRow({
      at: 1234,
      isErrand: true,
      missionId: MissionId.make("m1"),
      news: "First line\nSecond line",
      outpostId: WorkspaceId.make("w1"),
      outpostName: "foundry",
      questTitle: "Build UI",
      status: "Attention",
      threadId: ThreadId.make("t2"),
      title: "Check layout",
    });
    expect(row).toEqual({
      at: 1234,
      context: "foundry · Build UI",
      id: "t2",
      news: "First line",
      status: "Attention",
      title: "Check layout",
    });
  });
});
