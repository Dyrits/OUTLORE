import { describe, expect, it } from "vitest";
import { initialLocation, navigate, panelScopeOf } from "../../src/shell/location";
import { windowViewOf } from "../../src/shell/windowView";

// Identifiers normally arrive branded from the service.
const quest = "quest" as import("@outlore/contracts").MissionId;
const ritual = "ritual" as import("@outlore/contracts").MissionId;
const thread = "thread" as import("@outlore/contracts").ThreadId;

describe("opening the window", () => {
  it("starts on the home screen, and resumes a destination that needs no selection", () => {
    expect(initialLocation(null).place).toBe("Home");
    expect(initialLocation("Lore").place).toBe("Lore");
    expect(initialLocation("Settings").place).toBe("Settings");
  });
  it("opens the Workshop at its first section, Look and feel, however the window resumed", () => {
    for (const resumed of [null, "Settings", "Outposts", "unknown"])
      expect(initialLocation(resumed).settingsSection).toBe("defaults");
  });
  it("returns the Workshop to its first section once the owner goes to another destination", () => {
    const inCompanions = navigate(initialLocation("Settings"), { section: "companions", type: "section" });
    expect(inCompanions.settingsSection).toBe("companions");
    expect(navigate(inCompanions, { place: "Lore", type: "place" }).settingsSection).toBe("defaults");
  });
  it("opens the home screen for a destination that no longer exists", () => {
    for (const retired of ["Guildmaster", "Quests", "Craft", "Library", "Charter", "Rituals"])
      expect(initialLocation(retired).place).toBe("Home");
  });
});

describe("navigating the window", () => {
  it("asks the channel's place afresh each time the owner presses an Outpost or something points at the channel", () => {
    const listing = { id: "outpost", name: "Outpost" };
    const pressed = navigate(initialLocation(null), { listing, type: "channel" });
    expect(windowViewOf(pressed).channelRequest).toEqual({ isPointingAtChannel: false });
    const pointed = navigate(pressed, { listing, shouldRevealChannel: true, type: "channel" });
    expect(pointed.channelRequest).toEqual({ isPointingAtChannel: true });
    expect(pointed.channelRequest).not.toBe(pressed.channelRequest);
    // Any other navigation clears the request, so the channel is not pointed at by what followed it.
    const opened = navigate(pointed, { id: quest, type: "quest" });
    expect(opened.channelRequest).toBeNull();
  });

  it("returns from a channel quest to the same outpost and Quests request", () => {
    const listing = { id: "outpost", name: "Outpost" };
    const channel = navigate(initialLocation(null), { listing, shouldShowQuests: true, type: "channel" });
    const opened = navigate(channel, { id: quest, origin: "channel", type: "quest" });
    expect(windowViewOf(opened).questReturn).toBe("channel");
    const back = navigate(opened, { type: "backFromQuest" });
    expect(back.openMission).toBeNull();
    expect(windowViewOf(back).channel?.id).toBe(listing.id);
    expect(windowViewOf(back).channel?.questsRequest).toBe(channel.listRequest);
  });

  it("returns from a Chronicle quest or errand to the Chronicle", () => {
    const chronicle = navigate(initialLocation(null), { place: "Chronicle", type: "place" });
    const opened = navigate(chronicle, { id: quest, origin: "chronicle", type: "quest" });
    expect(windowViewOf(opened).questReturn).toBe("chronicle");
    const errand = navigate(opened, { id: thread, missionId: quest, type: "thread" });
    expect(windowViewOf(errand).questReturn).toBe("chronicle");
    const back = navigate(errand, { type: "backFromQuest" });
    expect(back.openMission).toBeNull();
    expect(back.openThread).toBeNull();
    expect(back.place).toBe("Chronicle");
  });

  it("returns an errand the Chronicle opened itself to the Chronicle", () => {
    const chronicle = navigate(initialLocation(null), { place: "Chronicle", type: "place" });
    const errand = navigate(chronicle, { id: thread, missionId: quest, origin: "chronicle", type: "thread" });
    expect(windowViewOf(errand).questReturn).toBe("chronicle");
    expect(navigate(errand, { type: "backFromQuest" }).place).toBe("Chronicle");
  });

  it("returns a quest picked from the bar to the Chronicle when no outpost is told, however the quest was reached", () => {
    const channel = navigate(initialLocation(null), { listing: null, type: "channel" });
    const opened = navigate(channel, { id: quest, type: "quest" });
    const back = navigate(opened, { type: "backFromQuest" });
    expect(back).toMatchObject({ openMission: null, openThread: null, place: "Chronicle" });
  });

  it("returns a quest to its outpost's channel with a parent event, as the bar's Back does", () => {
    const opened = navigate(initialLocation(null), { id: quest, type: "quest" });
    const back = navigate(opened, { quest: { workspaceId: "outpost", workspaceName: "Outpost" }, type: "parent" });
    expect(back).toMatchObject({
      listedOutpost: { id: "outpost", name: "Outpost" },
      openMission: null,
      place: "Channel",
    });
  });

  it("opens the requested outpost or Borderlands on its Quests tab on every press", () => {
    for (const listing of [{ id: "outpost", name: "Outpost" }, null]) {
      const action = { listing, shouldShowQuests: true, type: "channel" } as const;
      const first = navigate(initialLocation(null), action);
      const second = navigate(first, action);
      expect(windowViewOf(first).channel?.id).toBe(listing?.id ?? null);
      expect(windowViewOf(first).channel?.questsRequest).toEqual({ tab: "quests" });
      expect(windowViewOf(second).channel?.questsRequest).not.toBe(windowViewOf(first).channel?.questsRequest);
      expect(windowViewOf(navigate(second, { listing, type: "channel" })).channel?.questsRequest).toBeNull();
    }
  });
  it("opens the quest itself on Errands, including when an errand was selected", () => {
    const before = navigate(initialLocation(null), { id: thread, missionId: quest, type: "thread" });
    const next = navigate(before, { id: quest, shouldShowErrands: true, type: "quest" });
    expect(windowViewOf(next)).toMatchObject({
      errandsRequest: { tab: "errands" },
      openMission: quest,
      openThread: null,
    });
    expect(windowViewOf(navigate(next, { id: quest, type: "quest" })).errandsRequest).toBeNull();
  });
  it("closes the side menu when a quest opens", () => {
    const menu = navigate(initialLocation(null), { isOpen: true, type: "menu" });
    const next = navigate(menu, { id: quest, type: "quest" });
    expect(next.openMission).toBe(quest);
    expect(next.isMenuOpen).toBe(false);
  });
  it("closes Journal, Lore and Budget when choosing an errand without remounting the quest", () => {
    const opened = navigate(initialLocation(null), { id: quest, type: "quest" });
    for (const page of [
      { kind: "journal" },
      { id: thread, kind: "lore", title: "Thread" },
      { kind: "budget", scope: "Mission" },
    ] as const) {
      const next = navigate(navigate(opened, { page, type: "page" }), { id: thread, missionId: quest, type: "thread" });
      expect(next.page).toBeNull();
      expect(next.openThread).toBe(thread);
      expect(next.openCount).toBe(opened.openCount);
    }
  });
  it("closes the thread selection with its quest", () => {
    const next = navigate(navigate(initialLocation(null), { id: thread, missionId: quest, type: "thread" }), {
      type: "close",
    });
    expect(next.openMission).toBeNull();
    expect(next.openThread).toBeNull();
  });
  it("opens the side menu over the screen and closes it on any destination", () => {
    const menu = navigate(initialLocation(null), { isOpen: true, type: "menu" });
    expect(menu.isMenuOpen).toBe(true);
    expect(navigate(menu, { place: "Settings", type: "place" })).toMatchObject({
      isMenuOpen: false,
      place: "Settings",
    });
    expect(navigate(menu, { listing: null, type: "channel" }).isMenuOpen).toBe(false);
  });
  it("closes the Menu again, leaving the screen beneath it as it was", () => {
    const lore = navigate(initialLocation(null), { place: "Lore", type: "place" });
    const menu = navigate(lore, { isOpen: true, type: "menu" });
    const closed = navigate(menu, { isOpen: false, type: "menu" });
    expect(closed.place).toBe("Lore");
    expect(closed.isMenuOpen).toBe(false);
  });
  it("returns an archived quest to its parent outpost's channel", () => {
    const next = navigate(initialLocation(null), {
      quest: { workspaceId: "outpost", workspaceName: "Outpost" },
      type: "parent",
    });
    expect(next.place).toBe("Channel");
    expect(next.listedOutpost).toEqual({ id: "outpost", name: "Outpost" });
  });
  it("clears host-specific selections and coverings when choosing another host", () => {
    const next = navigate(
      {
        ...initialLocation(null),
        listedOutpost: { id: "outpost", name: "Outpost" },
        openMission: quest,
        openThread: thread,
      },
      { type: "host" },
    );
    expect(next).toMatchObject({
      listedOutpost: null,
      openMission: null,
      openThread: null,
    });
  });
  it("scopes the panel to its page without changing scope for a covering layer", () => {
    const initial = initialLocation(null);
    expect(panelScopeOf(navigate(initial, { isOpen: true, type: "menu" }))).toEqual(panelScopeOf(initial));
    expect(panelScopeOf(navigate(initial, { page: { kind: "journal" }, type: "page" }))).not.toEqual(
      panelScopeOf(initial),
    );
  });
});

describe("the Workshop icon", () => {
  it("opens the Workshop, and a second press goes back to where the owner was", () => {
    const inQuest = navigate(initialLocation(null), { id: quest, type: "quest" });
    const inWorkshop = navigate(inQuest, { type: "workshop" });
    expect(inWorkshop.place).toBe("Settings");
    expect(inWorkshop.openMission).toBeNull();
    const back = navigate(inWorkshop, { type: "workshop" });
    expect(back.place).toBe(inQuest.place);
    expect(back.openMission).toBe(quest);
    expect(back.workshopReturn).toBeNull();
  });

  it("goes to the home screen when the Workshop was opened by other means", () => {
    const opened = navigate(initialLocation("Settings"), { type: "workshop" });
    expect(opened.place).toBe("Home");
  });

  it("forgets where to go back to once the owner goes elsewhere", () => {
    const inWorkshop = navigate(navigate(initialLocation(null), { id: quest, type: "quest" }), { type: "workshop" });
    const elsewhere = navigate(inWorkshop, { id: "other" as typeof quest, type: "quest" });
    expect(elsewhere.workshopReturn).toBeNull();
    expect(navigate(elsewhere, { type: "workshop" }).place).toBe("Settings");
  });

  it("keeps its way back while the owner moves inside the Workshop", () => {
    const inWorkshop = navigate(navigate(initialLocation(null), { id: quest, type: "quest" }), { type: "workshop" });
    const inSection = navigate(inWorkshop, { section: "companions", type: "section" });
    expect(navigate(inSection, { type: "workshop" }).openMission).toBe(quest);
  });
});

describe("the Ritual form over the conversation area", () => {
  it("covers a quest without leaving it, and Back returns to the same panes", () => {
    const inQuest = navigate(initialLocation(null), { id: quest, type: "quest" });
    const covered = navigate(inQuest, {
      target: { kind: "create", originMissionId: quest, outpostId: null, outpostPath: null },
      type: "ritualForm",
    });
    expect(covered.ritualForm).toEqual({
      kind: "create",
      originMissionId: quest,
      outpostId: null,
      outpostPath: null,
    });
    // The quest stays open beneath the form, so its panes wait as they were and keep their state.
    expect(covered.openMission).toBe(quest);
    const back = navigate(covered, { target: null, type: "ritualForm" });
    expect(back.ritualForm).toBeNull();
    expect(back.openMission).toBe(quest);
    expect(back.openCount).toBe(inQuest.openCount);
  });

  it("closes with a destination, so a saved Ritual replaces the form with its conversation", () => {
    const covered = navigate(navigate(initialLocation(null), { id: quest, type: "quest" }), {
      target: { kind: "create", originMissionId: null, outpostId: null, outpostPath: "/outpost" },
      type: "ritualForm",
    });
    const saved = navigate(covered, { id: ritual, type: "quest" });
    expect(saved.ritualForm).toBeNull();
    expect(saved.openMission).toBe(ritual);
  });

  it("closes the side menu it was opened from, as any newly opened screen's own coverings", () => {
    const menu = navigate(initialLocation(null), { isOpen: true, type: "menu" });
    const covered = navigate(menu, {
      target: { kind: "create", originMissionId: null, outpostId: null, outpostPath: null },
      type: "ritualForm",
    });
    expect(covered.isMenuOpen).toBe(false);
    expect(windowViewOf(covered).ritualForm).toEqual({
      kind: "create",
      originMissionId: null,
      outpostId: null,
      outpostPath: null,
    });
  });
});

describe("the errand starter over a narrow quest", () => {
  it("covers the quest or errand without leaving it, and closes on navigation", () => {
    const inErrand = navigate(navigate(initialLocation(null), { id: quest, type: "quest" }), {
      id: thread,
      missionId: quest,
      type: "thread",
    });
    const started = navigate(inErrand, { isOpen: true, type: "errandStarter" });
    expect(started).toMatchObject({
      isErrandStarterOpen: true,
      openCount: inErrand.openCount,
      openMission: quest,
      openThread: thread,
    });
    expect(windowViewOf(started).isErrandStarterOpen).toBe(true);
    const closed = navigate(started, { isOpen: false, type: "errandStarter" });
    expect(closed).toMatchObject({ isErrandStarterOpen: false, openMission: quest, openThread: thread });
    expect(navigate(started, { place: "Chronicle", type: "place" }).isErrandStarterOpen).toBe(false);
  });
});

describe("restoring a location", () => {
  it("shows exactly the location it is given", () => {
    const left = navigate(initialLocation(null), { id: quest, type: "quest" });
    expect(navigate(initialLocation(null), { location: left, type: "restore" })).toBe(left);
  });
  it("drops a split the panes never opened when the location comes back", () => {
    const withSplit = navigate(initialLocation(null), {
      id: thread,
      missionId: quest,
      shouldSplitPane: true,
      type: "thread",
    });
    expect(windowViewOf(withSplit).pendingPaneSplit).toBe(thread);
    expect(navigate(initialLocation(null), { location: withSplit, type: "restore" }).pendingPaneSplit).toBeNull();
  });
});

describe("asking the panes to open a thread in a new split", () => {
  it("keeps the split ask until the panes open it, and clears it then", () => {
    const split = navigate(initialLocation(null), {
      id: thread,
      missionId: quest,
      shouldSplitPane: true,
      type: "thread",
    });
    expect(windowViewOf(split).pendingPaneSplit).toBe(thread);
    expect(windowViewOf(navigate(split, { type: "paneSplitHandled" })).pendingPaneSplit).toBeNull();
  });

  it("clears the split ask when another thread opens without it or another destination is chosen", () => {
    const split = navigate(initialLocation(null), {
      id: thread,
      missionId: quest,
      shouldSplitPane: true,
      type: "thread",
    });
    const opened = navigate(split, { id: thread, missionId: quest, type: "thread" });
    expect(opened.pendingPaneSplit).toBeNull();
    const again = navigate(opened, {
      id: thread,
      missionId: quest,
      shouldSplitPane: true,
      type: "thread",
    });
    expect(navigate(again, { place: "Chronicle", type: "place" }).pendingPaneSplit).toBeNull();
  });
});

describe("asking the panes to reopen the last closed one", () => {
  it("raises a count the panes watch", () => {
    const asked = navigate(initialLocation(null), { type: "reopenPane" });
    expect(windowViewOf(asked).reopenPaneCount).toBe(1);
  });

  it("does not ask again when a Realm's location is restored", () => {
    const asked = navigate(initialLocation(null), { type: "reopenPane" });
    expect(navigate(asked, { location: initialLocation(null), type: "restore" }).reopenPaneCount).toBe(1);
  });
});
