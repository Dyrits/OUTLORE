import { MissionId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { initialLocation, navigate, showQuestItself } from "../../src/shell/location";

describe("showing a quest's own conversation", () => {
  it("counts a new opening only for a quest that was not open", () => {
    const calm = MissionId.make("calm");
    const opened = navigate(initialLocation(null), showQuestItself(calm));
    expect(opened).toMatchObject({ openCount: 1, openMission: "calm", openThread: null });
    expect(navigate(opened, showQuestItself(calm)).openCount).toBe(1);
  });
});
