import { describe, expect, it } from "vitest";
import { changed, changedWith, unchanged } from "../../src/command/followUps.ts";

describe("combining the follow-ups of nested operations", () => {
  it("carries every list of the nested operations ahead of its own, each entry once", () => {
    const first = changed("first", { missionsToWake: ["m1"], threadsToWake: ["t1"], turnsToCancel: ["c1"] });
    const second = changed("second", {
      missionsToRemoveScratch: ["m2"],
      shouldStopConnectorCalls: true,
      threadsToWake: ["t2", "t1"],
      threadsToWithdraw: ["w1"],
    });

    const done = changedWith("whole", [first, second], { threadsToWake: ["t3", "t2"], turnsToCancel: ["c2"] });

    expect(done).toEqual({
      followUps: {
        isChanged: true,
        missionsToRemoveScratch: ["m2"],
        missionsToWake: ["m1"],
        shouldStopConnectorCalls: true,
        threadsToWake: ["t1", "t2", "t3"],
        threadsToWithdraw: ["w1"],
        topics: null,
        turnsToCancel: ["c1", "c2"],
      },
      value: "whole",
    });
  });

  it("reports a change and only its own topics, whatever the nested operations reported", () => {
    const nested = unchanged(null, { topics: ["spend"] });

    expect(changedWith(null, [nested]).followUps).toMatchObject({ isChanged: true, topics: null });
    expect(changedWith(null, [nested], { topics: ["spend"] }).followUps.topics).toEqual(["spend"]);
  });
});
