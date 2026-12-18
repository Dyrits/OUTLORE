import { describe, expect, it } from "vitest";
import { narrowLayersOf, wideLayersOf } from "../../src/shell/windowLayers";
import { hasConversationPanes, windowViewOf } from "../../src/shell/windowView";
import { locations } from "../fixtures/windowLocations";

const viewAt = (name: string) => {
  const location = locations[name];
  if (location === undefined) throw new Error(`No location named ${name}`);
  return windowViewOf(location);
};
const shown = { isShown: true };
const parked = { isShown: false };

describe("the wide window's layers", () => {
  it.each([
    ["home", shown, null],
    ["channelQuest", shown, null],
    ["channelWorkshop", parked, "Settings"],
    ["questWorkshop", parked, "Settings"],
    ["channelForm", parked, "RitualForm"],
    ["questWorkshopForm", parked, "RitualForm"],
    ["inbox", null, "Inbox"],
    ["inboxForm", null, "RitualForm"],
    ["workshopFromHome", null, "Settings"],
  ])("draws the layers of %s", (name, columns, cover) => {
    expect(wideLayersOf(viewAt(name))).toEqual({ columns, cover });
  });
});

describe("the narrow window's layers", () => {
  it.each([
    ["channel", shown, null, null, false],
    ["channelQuest", parked, shown, null, false],
    ["channelWorkshop", parked, null, "Settings", false],
    ["channelForm", parked, null, "RitualForm", false],
    ["channelQuestForm", parked, parked, "RitualForm", false],
    ["quest", null, shown, null, false],
    ["questStarter", null, parked, null, true],
    ["questStarterForm", null, parked, "RitualForm", false],
    ["starterNoQuest", null, null, "Home", false],
    ["questWorkshop", null, null, "Settings", false],
    ["inbox", null, null, "Inbox", false],
  ])("draws the layers of %s", (name, channel, quest, cover, isErrandStarterShown) => {
    expect(narrowLayersOf(viewAt(name))).toEqual({ channel, cover, isErrandStarterShown, quest });
  });
});

describe("the quest the window stands on", () => {
  it("is the open one, or the one waiting behind the Workshop", () => {
    expect(viewAt("quest").quest?.openMission).toBe("q1");
    expect(viewAt("questWorkshop").quest?.openMission).toBe("q1");
    expect(viewAt("questWorkshop").openMission).toBeNull();
    expect(viewAt("inbox").quest).toBeNull();
  });
});

describe("where the wide window draws its conversations as panes", () => {
  it.each([
    ["home", true],
    ["channel", true],
    ["channelQuest", true],
    ["quest", true],
    ["inbox", false],
    ["lore", false],
    ["workshopFromHome", false],
  ])("%s: %s", (name, hasPanes) => {
    // The columns draw their own islands, so a window that stands on them must not wrap them in one more island.
    expect(hasConversationPanes(viewAt(name))).toBe(hasPanes);
  });

  it("agrees with the layers: wherever the columns are shown, the conversations are panes", () => {
    for (const name of Object.keys(locations)) {
      const view = viewAt(name);
      if (wideLayersOf(view).columns?.isShown === true) expect(hasConversationPanes(view), name).toBe(true);
    }
  });
});
