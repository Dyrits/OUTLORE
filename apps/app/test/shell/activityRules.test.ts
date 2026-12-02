import type { MissionId, RealmActivityRow, ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { emptyActivity, openActivityRow } from "../../src/shell/realmSidebar/activityRules";

const row = (isErrand: boolean): RealmActivityRow => ({
  errandCount: 0,
  isErrand,
  missionId: "quest-1" as MissionId,
  outpostId: null,
  outpostName: null,
  since: 0,
  state: "Attention",
  threadId: "thread-2" as ThreadId,
  title: "Approve",
});

describe("opening a row of Needs you or Running", () => {
  it("opens the quest for a quest row", () => {
    const opened: string[] = [];
    openActivityRow(row(false), {
      onOpenMission: (id) => opened.push(`quest ${id}`),
      onOpenThread: (id, thread) => opened.push(`errand ${id} ${thread}`),
    });
    expect(opened).toEqual(["quest quest-1"]);
  });

  it("opens the errand inside its quest for an errand row", () => {
    const opened: string[] = [];
    openActivityRow(row(true), {
      onOpenMission: (id) => opened.push(`quest ${id}`),
      onOpenThread: (id, thread) => opened.push(`errand ${id} ${thread}`),
    });
    expect(opened).toEqual(["errand quest-1 thread-2"]);
  });
});

describe("the activity shown before the host answers", () => {
  it("has nothing that needs the owner and nothing running", () => {
    expect(emptyActivity).toEqual({ needsYou: [], running: [] });
  });
});
