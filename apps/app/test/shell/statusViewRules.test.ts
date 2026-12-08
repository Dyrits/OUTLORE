import { MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  panelRowOfStatusRow,
  selectedStatusRowIdOf,
  statusRowContextOf,
} from "../../src/shell/realmSidebar/statusViewRules";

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

  it("selects the active errand thread, or the matching non-errand quest row when activeThreadId is null", () => {
    const m1 = MissionId.make("m1");
    const m2 = MissionId.make("m2");
    const tQuest = ThreadId.make("t-quest");
    const tErrand = ThreadId.make("t-errand");
    const rows = [
      { isErrand: false, missionId: m1, threadId: tQuest },
      { isErrand: true, missionId: m1, threadId: tErrand },
    ];
    expect(selectedStatusRowIdOf(rows, m1, tErrand)).toBe(tErrand);
    expect(selectedStatusRowIdOf(rows, m1, null)).toBe(tQuest);
    expect(selectedStatusRowIdOf(rows, m2, null)).toBeNull();
    expect(selectedStatusRowIdOf(rows, null, null)).toBeNull();
  });
});
