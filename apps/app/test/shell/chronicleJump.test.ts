import type { MissionId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { isOnShowOf, isOverOf, type Jump, type JumpView } from "../../src/shell/chronicleJump";

const quest = "q1" as MissionId;
const target = { messageId: null, questionId: null, threadId: null, waitingAt: null };
const toQuest: Jump = { kind: "mission", missionId: quest, target };
const toChannel: Jump = { kind: "channel", outpostId: "a", target };
const toBorderlands: Jump = { kind: "channel", outpostId: null, target };

const elsewhere: JumpView = { channel: null, errandsRequest: null, openMission: null, place: "Inbox" };
const onQuest: JumpView = { ...elsewhere, openMission: quest };
const onErrands: JumpView = { ...onQuest, errandsRequest: { tab: "errands" } };
const channelOn = (id: string | null): JumpView => ({
  ...elsewhere,
  channel: { id, name: "Outpost", questsRequest: null },
  place: "Channel",
});

describe("a jump to an entry", () => {
  it("is on show on its quest, and not on the quest's errands", () => {
    expect(isOnShowOf(toQuest, onQuest)).toBe(true);
    expect(isOnShowOf(toQuest, onErrands)).toBe(false);
    expect(isOnShowOf(toQuest, elsewhere)).toBe(false);
  });

  it("is on show on its channel with no quest over it", () => {
    expect(isOnShowOf(toChannel, channelOn("a"))).toBe(true);
    expect(isOnShowOf(toBorderlands, channelOn(null))).toBe(true);
    expect(isOnShowOf(toChannel, channelOn("b"))).toBe(false);
    expect(isOnShowOf(toChannel, { ...channelOn("a"), openMission: quest })).toBe(false);
  });

  it("waits for its conversation, and is over once that was shown and left", () => {
    expect(isOverOf(toQuest, elsewhere, false)).toBe(false);
    expect(isOverOf(toQuest, onQuest, true)).toBe(false);
    expect(isOverOf(toQuest, elsewhere, true)).toBe(true);
    expect(isOverOf(toChannel, channelOn("b"), true)).toBe(true);
  });

  it("is over when its quest is opened on its errands, shown before or not", () => {
    expect(isOverOf(toQuest, onErrands, false)).toBe(true);
    expect(isOverOf(toChannel, onErrands, false)).toBe(false);
  });
});
