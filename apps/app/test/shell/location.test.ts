import { describe, expect, it } from "vitest";
import { initialLocation, keptOriginOf, navigate, panelScopeOf, type QuestOrigin } from "../../src/shell/location";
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
  it("resumes at Home a window that was left on the Chronicler screen, which no longer exists", () => {
    expect(initialLocation("Chronicler").place).toBe("Home");
  });
  it("opens the Workshop with no section chosen, however the window resumed", () => {
    for (const resumed of [null, "Settings", "Outposts", "unknown"])
      expect(initialLocation(resumed).settingsSection).toBeNull();
  });
  it("forgets the Workshop's section once the owner goes to another destination", () => {
    const inCompanions = navigate(initialLocation("Settings"), { section: "companions", type: "section" });
    expect(inCompanions.settingsSection).toBe("companions");
    expect(navigate(inCompanions, { place: "Lore", type: "place" }).settingsSection).toBeNull();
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

  it("returns from an Inbox or Chronicle quest or errand to the Inbox", () => {
    const chronicle = navigate(initialLocation(null), { place: "Chronicle", type: "place" });
    const opened = navigate(chronicle, { id: quest, origin: "chronicle", type: "quest" });
    expect(windowViewOf(opened).questReturn).toBe("chronicle");
    const errand = navigate(opened, { id: thread, missionId: quest, type: "thread" });
    expect(windowViewOf(errand).questReturn).toBe("chronicle");
    const back = navigate(errand, { type: "backFromQuest" });
    expect(back.openMission).toBeNull();
    expect(back.openThread).toBeNull();
    expect(back.place).toBe("Inbox");
  });

  it("sends a quest reached from a row's quest back to the Inbox too, and keeps any other origin", () => {
    const origins: ReadonlyArray<QuestOrigin | null> = ["archive", "channel", "chronicle", "inbox", "quests", null];
    expect(origins.map(keptOriginOf)).toEqual(["archive", "channel", "inbox", "inbox", "quests", undefined]);
    const opened = navigate(initialLocation(null), { id: quest, origin: "inbox", type: "quest" });
    expect(navigate(opened, { type: "backFromQuest" }).place).toBe("Inbox");
  });

  it("returns an errand the Chronicle opened itself to the Inbox", () => {
    const chronicle = navigate(initialLocation(null), { place: "Chronicle", type: "place" });
    const errand = navigate(chronicle, { id: thread, missionId: quest, origin: "chronicle", type: "thread" });
    expect(windowViewOf(errand).questReturn).toBe("chronicle");
    expect(navigate(errand, { type: "backFromQuest" }).place).toBe("Inbox");
  });

  it("returns a quest with no origin to the Inbox when no outpost is told, however the quest was reached", () => {
    const channel = navigate(initialLocation(null), { listing: null, type: "channel" });
    const opened = navigate(channel, { id: quest, type: "quest" });
    const back = navigate(opened, { type: "backFromQuest" });
    expect(back).toMatchObject({ openMission: null, openThread: null, place: "Inbox" });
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
  it("returns from a quest to the list it was opened from", () => {
    const back = (origin: "archive" | "channel" | "chronicle" | "quests") => {
      const lore = navigate(initialLocation(null), { place: "Lore", type: "place" });
      return navigate(navigate(lore, { id: quest, origin, type: "quest" }), { type: "backFromQuest" });
    };
    expect(back("quests")).toMatchObject({ openMission: null, place: "Quests" });
    expect(back("chronicle")).toMatchObject({ openMission: null, place: "Inbox" });
    expect(back("archive")).toMatchObject({ openMission: null, place: "Archived" });
    expect(back("channel")).toMatchObject({ openMission: null, place: "Lore" });
  });
  it("returns an archived quest to its parent outpost's channel", () => {
    const next = navigate(initialLocation(null), {
      quest: { workspaceId: "outpost", workspaceName: "Outpost" },
      type: "parent",
    });
    expect(next.place).toBe("Channel");
    expect(next.listedOutpost).toEqual({ id: "outpost", name: "Outpost" });
  });
  it("leaves a quest named as archived only while the window still shows it", () => {
    const parent = { workspaceId: "outpost", workspaceName: "Outpost" };
    const open = navigate(initialLocation(null), { id: quest, type: "quest" });
    expect(navigate(open, { left: quest, quest: parent, type: "parent" }).place).toBe("Channel");
    const selected = navigate(initialLocation(null), { id: quest, type: "select" });
    expect(navigate(selected, { left: quest, quest: parent, type: "parent" }).place).toBe("Channel");
    for (const elsewhere of [
      navigate(open, { id: ritual, type: "quest" }),
      navigate(open, { place: "Lore", type: "place" }),
    ])
      expect(navigate(elsewhere, { left: quest, quest: parent, type: "parent" })).toBe(elsewhere);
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
    expect(panelScopeOf(navigate(initial, { isOpen: true, type: "errandStarter" }))).toEqual(panelScopeOf(initial));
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
});
