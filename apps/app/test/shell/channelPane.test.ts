import { describe, expect, it } from "vitest";
import { type ChannelTab, channelTabNamesOf, initialChannelTabOf } from "../../src/shell/channelPane";

describe("the tabs a channel's pane offers", () => {
  it("leaves the Quests tab out on the wide window, with and without an Outpost", () => {
    expect(channelTabNamesOf({ hasOutpost: true, isTouch: false })).toEqual([
      "Missives",
      "Outpost",
      "Rituals",
      "History",
      "Companions",
    ]);
    expect(channelTabNamesOf({ hasOutpost: false, isTouch: false })).toEqual([
      "Missives",
      "Rituals",
      "History",
      "Companions",
    ]);
  });

  it("keeps the Quests and Rituals tabs on the narrow window, in its own order", () => {
    expect(channelTabNamesOf({ hasOutpost: true, isTouch: true })).toEqual([
      "Missives",
      "Quests",
      "Rituals",
      "History",
      "Outpost",
      "Companions",
    ]);
    expect(channelTabNamesOf({ hasOutpost: false, isTouch: true })).toEqual([
      "Missives",
      "Quests",
      "Rituals",
      "History",
      "Companions",
    ]);
  });
});

describe("the tab a channel's pane starts on", () => {
  it("never starts on Quests on the wide window, whatever it remembers or is asked", () => {
    const asked: ReadonlyArray<ChannelTab | null> = [null, "Quests", "Rituals"];
    for (const remembered of asked) {
      expect(initialChannelTabOf({ hasListRequest: false, isTouch: false, remembered })).toBe(
        remembered === "Quests" ? "Missives" : (remembered ?? "Missives"),
      );
      expect(initialChannelTabOf({ hasListRequest: true, isTouch: false, remembered })).toBe(
        remembered === "Quests" ? "Missives" : (remembered ?? "Missives"),
      );
    }
  });

  it("starts on Quests when the narrow window is asked for the list, else on what it remembers", () => {
    expect(initialChannelTabOf({ hasListRequest: true, isTouch: true, remembered: null })).toBe("Quests");
    expect(initialChannelTabOf({ hasListRequest: false, isTouch: true, remembered: "History" })).toBe("History");
    expect(initialChannelTabOf({ hasListRequest: false, isTouch: true, remembered: null })).toBe("Missives");
  });
});
