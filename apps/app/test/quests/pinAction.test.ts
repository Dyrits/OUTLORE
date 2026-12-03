import type { MissionId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { pinActionOf } from "../../src/quests/pinAction";

const missionId = "quest-1" as MissionId;

describe("the Pin action of a quest", () => {
  it("offers to pin a quest that is not pinned, whether or not the host sent a pin time", () => {
    expect(pinActionOf({ id: missionId, pinnedAt: null, state: "Resting" })).toEqual({
      label: "Pin",
      request: { _tag: "PinQuest", isPinned: true, missionId },
    });
    expect(pinActionOf({ id: missionId, state: "Resting" })?.label).toBe("Pin");
  });

  it("offers to unpin a pinned quest", () => {
    expect(pinActionOf({ id: missionId, pinnedAt: 5, state: "Resting" })).toEqual({
      label: "Unpin",
      request: { _tag: "PinQuest", isPinned: false, missionId },
    });
  });

  it("offers nothing for an archived quest, whose Pin the archive hides", () => {
    expect(pinActionOf({ id: missionId, pinnedAt: 5, state: "Archived" })).toBeNull();
  });
});
