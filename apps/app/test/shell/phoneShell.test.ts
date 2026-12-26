import type { MissionId, ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { initialLocation, type Location, navigate, type QuestOrigin } from "../../src/shell/location";
import { phoneBackOf, phoneShellOf, phoneTabs, type QuestOutpost } from "../../src/shell/phoneShell";
import type { Place } from "../../src/shell/placeCatalog";
import { wideLayersOf } from "../../src/shell/windowLayers";
import { hasConversationPanes, windowViewOf } from "../../src/shell/windowView";

const quest = "quest" as MissionId;
const errand = "errand" as ThreadId;
const start = initialLocation(null);
const outpost: QuestOutpost = { id: "outpost", name: "Outpost" };
const listing = { id: "outpost", name: "Outpost" };
const at = (place: Place) => navigate(start, { place, type: "place" });
const questFrom = (origin?: QuestOrigin) =>
  navigate(start, { id: quest, type: "quest", ...(origin === undefined ? {} : { origin }) });

describe("choosing the phone's tabs", () => {
  it("are always Inbox, Outposts, Quests and More, in that order", () => {
    expect(phoneTabs.map((tab) => tab.label)).toEqual(["Inbox", "Outposts", "Quests", "More"]);
  });

  it("start on the Inbox, which draws its own heading", () => {
    const inbox = { hasBar: true, isRoot: true, tab: "inbox", title: null };
    expect(phoneShellOf(start, false)).toEqual(inbox);
    expect(phoneShellOf(at("Chronicle"), false)).toEqual(inbox);
    expect(phoneShellOf(at("Inbox"), false)).toEqual(inbox);
  });

  it("open each tab on its own first screen", () => {
    for (const { id, place } of phoneTabs)
      expect(phoneShellOf(at(place), false)).toMatchObject({ isRoot: true, tab: id });
  });

  it("light Outposts on a channel, under a top bar with the channel's own header", () => {
    const channel = navigate(start, { listing, type: "channel" });
    expect(phoneShellOf(channel, false)).toEqual({ hasBar: true, isRoot: false, tab: "outposts", title: null });
  });

  it("light on a quest the tab it was opened from", () => {
    expect(phoneShellOf(questFrom("chronicle"), false).tab).toBe("inbox");
    expect(phoneShellOf(questFrom("channel"), false).tab).toBe("outposts");
    expect(phoneShellOf(questFrom("quests"), false).tab).toBe("quests");
    expect(phoneShellOf(questFrom(), false)).toEqual({ hasBar: true, isRoot: false, tab: "quests", title: null });
  });

  it("light More on its pages, named in the top bar", () => {
    const shellOf = (place: Place) => phoneShellOf(at(place), false);
    expect([shellOf("Lore"), shellOf("Archived"), shellOf("Reserves")]).toMatchObject([
      { hasBar: true, tab: "more", title: "Lore" },
      { hasBar: true, tab: "more", title: "Archive" },
      { hasBar: true, tab: "more", title: "Reserves" },
    ]);
  });
});

describe("showing or hiding the tabs", () => {
  it("is without them in the Workshop, which has its own way back", () => {
    expect(phoneShellOf(at("Settings"), false)).toEqual({
      hasBar: false,
      isRoot: false,
      tab: null,
      title: "Workshop",
    });
  });

  it("names a section of the Workshop in the top bar, and Back returns to the list, then to More", () => {
    const section = navigate(at("Settings"), { section: "companions", type: "section" });
    expect(phoneShellOf(section, false).title).toBe("Companions");
    expect(phoneBackOf(section, false, null)).toEqual({ section: null, type: "section" });
    const list = navigate(section, { section: null, type: "section" });
    expect(phoneShellOf(list, false).title).toBe("Workshop");
    expect(phoneBackOf(list, false, null)).toEqual({ place: "More", type: "place" });
  });

  it("closes the permissions over a section first, and names them", () => {
    const section = navigate(at("Settings"), { section: "companions", type: "section" });
    const permissions = navigate(section, { isOpen: true, type: "permissions" });
    expect(phoneShellOf(permissions, false).title).toBe("Permissions");
    expect(phoneBackOf(permissions, false, null)).toEqual({ isOpen: false, type: "permissions" });
  });

  it("is without them under the Ritual form, the quest panel and the errand starter", () => {
    const open = questFrom();
    expect(phoneShellOf(open, true).hasBar).toBe(false);
    const form = navigate(open, {
      target: { kind: "create", originMissionId: null, outpostId: null, outpostPath: null },
      type: "ritualForm",
    });
    expect(phoneShellOf(form, false).hasBar).toBe(false);
    expect(phoneShellOf(navigate(open, { isOpen: true, type: "errandStarter" }), false)).toEqual({
      hasBar: false,
      isRoot: false,
      tab: null,
      title: "New errand",
    });
  });
});

describe("pressing the phone's Back", () => {
  const press = (location: Location, held: QuestOutpost | null = outpost) => {
    const back = phoneBackOf(location, false, held);
    return back === null || back.type === "closeDetails" || back.type === "closeSheet"
      ? location
      : navigate(location, back);
  };

  it("leaves the app only from the Inbox", () => {
    expect(phoneBackOf(start, false, null)).toBeNull();
    expect(phoneBackOf(at("Inbox"), false, null)).toBeNull();
  });

  it("goes from another tab to the Inbox", () => {
    for (const place of ["Outposts", "Quests", "More"] as const) expect(press(at(place)).place).toBe("Inbox");
  });

  it("goes from a page of More, and from the Workshop, to More", () => {
    for (const place of ["Lore", "Archived", "Reserves", "Settings"] as const)
      expect(press(at(place)).place).toBe("More");
  });

  it("goes from an errand to its quest, then to its Outpost's channel, then to the Outposts", () => {
    const inErrand = navigate(questFrom("channel"), { id: errand, missionId: quest, type: "thread" });
    const toQuest = press(inErrand);
    expect(toQuest).toMatchObject({ openMission: quest, openThread: null });
    const toChannel = press(toQuest);
    expect(toChannel).toMatchObject({ listedOutpost: listing, openMission: null, place: "Channel" });
    expect(press(toChannel).place).toBe("Outposts");
  });

  it("returns the Borderlands' quest to the Borderlands' channel", () => {
    const toChannel = press(questFrom(), { id: null, name: null });
    expect(toChannel).toMatchObject({ listedOutpost: null, openMission: null, place: "Channel" });
  });

  it("returns a quest to the list it was opened from, whatever its Outpost", () => {
    expect(press(questFrom("chronicle"))).toMatchObject({ openMission: null, place: "Inbox" });
    expect(press(questFrom("archive"))).toMatchObject({ openMission: null, place: "Archived" });
    expect(phoneShellOf(questFrom("archive"), false).tab).toBe("more");
    expect(press(questFrom("quests"))).toMatchObject({ openMission: null, place: "Quests" });
  });

  it("returns a quest with no named Outpost yet to the Inbox", () => {
    expect(press(questFrom(), null)).toMatchObject({ openMission: null, place: "Inbox" });
  });

  it("closes the quest panel and a quest page one layer at a time", () => {
    const open = questFrom();
    expect(phoneBackOf(open, true, outpost)).toEqual({ type: "closeDetails" });
    const paged = navigate(open, { page: { kind: "journal" }, type: "page" });
    expect(press(paged).page).toBeNull();
  });

  it("closes a full-screen sheet before anything beneath it", () => {
    expect(phoneBackOf(questFrom(), true, outpost, true)).toEqual({ type: "closeSheet" });
  });

  it("closes the form, then the errand starter, then Chronicler's budget, then the quest panel", () => {
    const all = {
      ...start,
      isChroniclerBudgetOpen: true,
      isErrandStarterOpen: true,
      openMission: quest,
      ritualForm: { kind: "create", originMissionId: null, outpostId: null, outpostPath: null } as const,
    };
    expect(phoneBackOf(all, true, outpost)).toEqual({ target: null, type: "ritualForm" });
    const noForm = { ...all, ritualForm: null };
    expect(phoneBackOf(noForm, true, outpost)).toEqual({ isOpen: false, type: "errandStarter" });
    const noStarter = { ...noForm, isErrandStarterOpen: false };
    expect(phoneBackOf(noStarter, true, outpost)).toEqual({ isOpen: false, type: "chroniclerBudget" });
    expect(phoneBackOf({ ...noStarter, isChroniclerBudgetOpen: false }, true, outpost)).toEqual({
      type: "closeDetails",
    });
  });
});

describe("widening a phone's window on one of its lists", () => {
  it("shows Home's columns, which have no such list, with no island of the frame around them", () => {
    for (const place of ["Outposts", "Quests", "More"] as const) {
      expect(wideLayersOf(windowViewOf(at(place)))).toEqual({ columns: { isShown: true }, cover: null });
      expect(hasConversationPanes(at(place))).toBe(true);
    }
  });
});
