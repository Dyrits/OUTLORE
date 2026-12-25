import { describe, expect, it } from "vitest";
import { type ChannelTab, channelTabNamesOf, initialChannelTabOf } from "../../src/shell/channelPane";

describe("the tabs a channel's pane offers", () => {
  it("lists the Quests tab second, and the Outpost tab only where there is an Outpost", () => {
    expect(channelTabNamesOf({ hasOutpost: true })).toEqual([
      "Missives",
      "Quests",
      "Rituals",
      "History",
      "Outpost",
      "Companions",
    ]);
    expect(channelTabNamesOf({ hasOutpost: false })).toEqual([
      "Missives",
      "Quests",
      "Rituals",
      "History",
      "Companions",
    ]);
  });
});

describe("the tab a channel's pane starts on", () => {
  it("keeps what the wide window remembers, the Quests notch asking only a narrow one for the list", () => {
    const asked: ReadonlyArray<ChannelTab | null> = [null, "Quests", "Rituals"];
    for (const remembered of asked)
      for (const hasListRequest of [false, true])
        expect(initialChannelTabOf({ hasListRequest, isTouch: false, remembered })).toBe(remembered ?? "Missives");
  });

  it("starts on Quests when the narrow window is asked for the list, else on what it remembers", () => {
    expect(initialChannelTabOf({ hasListRequest: true, isTouch: true, remembered: null })).toBe("Quests");
    expect(initialChannelTabOf({ hasListRequest: false, isTouch: true, remembered: "History" })).toBe("History");
    expect(initialChannelTabOf({ hasListRequest: false, isTouch: true, remembered: null })).toBe("Missives");
  });
});
