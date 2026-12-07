import { MessageId, MissionId, type Suggestion } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { forwardMarkOf } from "../../src/conversation/forwardMarkRules";
import { settledSuggestionLabelOf } from "../../src/foundation/labels";

// Tasks 35 & 36: forward marks in channel and quest messages, and settled forward choice labels.

describe("forward marks and choice labels", () => {
  it("formats Forwarded to and Forwarded from marks and returns null for plain messages", () => {
    expect(forwardMarkOf({})).toBeNull();
    expect(forwardMarkOf({ forwardedTo: { missionId: MissionId.make("m-1"), title: "Build" } })).toEqual({
      kind: "to",
      missionId: MissionId.make("m-1"),
      prefix: "Forwarded to ",
      title: "Build",
    });
    expect(forwardMarkOf({ forwardedFrom: { outpostName: "Forge" } })).toEqual({
      kind: "from",
      text: "Forwarded from Forge",
    });
    expect(forwardMarkOf({ forwardedFrom: { outpostName: "the Borderlands" } })).toEqual({
      kind: "from",
      text: "Forwarded from the Borderlands",
    });
  });

  it("labels settled forward choice cards cleanly", () => {
    const base = {
      forwardMessageId: MessageId.make("msg-1"),
      isFromGuildmaster: true,
      isRitual: false,
      outcome: "Continued",
    } as Suggestion;
    expect(settledSuggestionLabelOf(base)).toBe("Forwarded to quest");
    expect(settledSuggestionLabelOf({ ...base, outcome: "KeptHere" })).toBe("Kept in this conversation");
    expect(settledSuggestionLabelOf({ ...base, outcome: "Withdrawn" })).toBe("Forward choice withdrawn");
  });
});
