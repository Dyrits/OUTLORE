import { MissionId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { startOutpostOf } from "../../src/shell/sidebarStartRules";
import { missionSummaryOf } from "../fixtures/missionSummary";

const missions = [missionSummaryOf("in-b", "outpost-b"), missionSummaryOf("wild", null)];
const outposts = [{ id: WorkspaceId.make("outpost-a") }, { id: WorkspaceId.make("outpost-b") }];

describe("startOutpostOf", () => {
  it("starts in the open quest's Outpost, over the page on show", () => {
    expect(startOutpostOf(missions, outposts, MissionId.make("in-b"), "outpost-a")).toBe("outpost-b");
  });

  it("starts in the Borderlands from a Borderlands quest, whatever page is on show", () => {
    expect(startOutpostOf(missions, outposts, MissionId.make("wild"), "outpost-a")).toBeNull();
  });

  it("starts in the Outpost whose page is on show when no quest is open", () => {
    expect(startOutpostOf(missions, outposts, null, "outpost-a")).toBe("outpost-a");
  });

  it("starts in the Borderlands from any other screen, or for an Outpost the Realm does not list", () => {
    expect(startOutpostOf(missions, outposts, null, undefined)).toBeNull();
    expect(startOutpostOf(missions, outposts, null, null)).toBeNull();
    expect(startOutpostOf(missions, outposts, null, "gone")).toBeNull();
  });
});
