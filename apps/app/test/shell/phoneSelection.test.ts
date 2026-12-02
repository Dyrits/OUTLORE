import { defaultRealmId, type MissionId, RealmId, type ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { initialLocation, navigate } from "../../src/shell/location";
import {
  barIconsOf,
  barSlotsOf,
  chosenEventOf,
  emptySelection,
  heldChoiceOf,
  listingOfOutpost,
  outpostOfListing,
  type PhoneSelection,
  questOutpostOf,
  realmActiveOf,
  reconcileSelection,
  selectionOf,
  tappedTabOf,
} from "../../src/shell/phoneSelection";

const quest = "quest" as MissionId;
const other = "other" as MissionId;
const errand = "errand" as ThreadId;
const start = initialLocation(null);
const outpost = { id: "outpost", name: "Outpost" };
const borderlands = { id: null, name: "Borderlands" };
const chosenOutpost: PhoneSelection = { errand: null, outpost, quest: null };
const chosenQuest: PhoneSelection = { errand: null, outpost, quest };
const chosenErrand: PhoneSelection = { errand, outpost, quest };

describe("tracking the bar's selection", () => {
  it("starts with nothing chosen, so the bar holds the Chronicle and Outposts tabs only", () => {
    expect(barSlotsOf(emptySelection)).toEqual({ hasErrands: false, hasQuests: false });
  });

  it("chooses an outpost when its channel shows, and so adds the Quests tab", () => {
    const channel = navigate(start, { listing: outpost, type: "channel" });
    const selection = selectionOf(emptySelection, channel, null);
    expect(selection).toEqual(chosenOutpost);
    expect(barSlotsOf(selection)).toEqual({ hasErrands: false, hasQuests: true });
  });

  it("reads the Borderlands as an outpost with no id", () => {
    const channel = navigate(start, { listing: null, type: "channel" });
    expect(selectionOf(emptySelection, channel, null).outpost).toEqual(borderlands);
    expect(outpostOfListing(null)).toEqual(borderlands);
    expect(listingOfOutpost(borderlands)).toBeNull();
    expect(listingOfOutpost(outpost)).toEqual(outpost);
  });

  it("chooses a quest and its outpost when the quest shows, and so adds the Errands tab", () => {
    const opened = navigate(start, { id: quest, type: "quest" });
    const selection = selectionOf(emptySelection, opened, outpost);
    expect(selection).toEqual(chosenQuest);
    expect(barSlotsOf(selection)).toEqual({ hasErrands: true, hasQuests: true });
  });

  it("chooses an errand when it shows, and keeps it while its quest shows again", () => {
    const inErrand = navigate(navigate(start, { id: quest, type: "quest" }), {
      id: errand,
      missionId: quest,
      type: "thread",
    });
    expect(selectionOf(chosenQuest, inErrand, outpost)).toEqual(chosenErrand);
    const backInQuest = navigate(inErrand, { id: null, missionId: quest, type: "thread" });
    expect(selectionOf(chosenErrand, backInQuest, outpost)).toBe(chosenErrand);
  });

  it("drops the errand when another quest shows", () => {
    const next = navigate(start, { id: other, type: "quest" });
    expect(selectionOf(chosenErrand, next, outpost)).toEqual({ errand: null, outpost, quest: other });
  });

  it("keeps its choice on the Chronicle and on the places of the side menu, so the tabs lead back", () => {
    for (const place of ["Chronicle", "Lore", "Settings"] as const)
      expect(selectionOf(chosenErrand, navigate(start, { place, type: "place" }), null)).toBe(chosenErrand);
  });

  it("keeps the quest and errand when the same outpost's channel shows, and drops them for another outpost", () => {
    expect(selectionOf(chosenErrand, navigate(start, { listing: outpost, type: "channel" }), null)).toBe(chosenErrand);
    const elsewhere = navigate(start, { listing: { id: "second", name: "Second" }, type: "channel" });
    expect(selectionOf(chosenErrand, elsewhere, null)).toEqual({
      errand: null,
      outpost: { id: "second", name: "Second" },
      quest: null,
    });
    expect(selectionOf(chosenErrand, navigate(start, { listing: null, type: "channel" }), null)).toEqual({
      errand: null,
      outpost: borderlands,
      quest: null,
    });
  });

  it("keeps the outpost it had while a quest's outpost is not known yet", () => {
    const opened = navigate(start, { id: quest, type: "quest" });
    expect(selectionOf(chosenOutpost, opened, null).outpost).toEqual(outpost);
  });

  it("keeps the Quests tab visible when a quest is chosen before its outpost is known", () => {
    expect(barSlotsOf({ errand: null, outpost: null, quest })).toEqual({ hasErrands: true, hasQuests: true });
  });

  it("clears archived or deleted outposts, quests and errands from the bar once they are no longer open", () => {
    const active = { missions: [{ id: quest }], workspaces: [{ id: "outpost" }] };
    expect(reconcileSelection(chosenErrand, active, start)).toBe(chosenErrand);
    const archivedQuest = { missions: [], workspaces: [{ id: "outpost" }] };
    // While the archived quest itself is open, keep it in the bar; once elsewhere, clear it.
    expect(reconcileSelection(chosenQuest, archivedQuest, navigate(start, { id: quest, type: "quest" }))).toBe(
      chosenQuest,
    );
    expect(reconcileSelection(chosenErrand, archivedQuest, start)).toEqual(chosenOutpost);
    // An archived or deleted outpost clears the whole chain.
    expect(reconcileSelection(chosenErrand, { missions: [], workspaces: [] }, start)).toEqual(emptySelection);
    // A deleted or archived errand is cleared once its quest's threads load and it is not open.
    const questThreads = {
      missionId: quest,
      threads: [{ id: errand, isArchived: true, parentId: "top" as ThreadId }],
    };
    expect(reconcileSelection(chosenErrand, active, start, questThreads)).toEqual(chosenQuest);
    expect(
      reconcileSelection(
        chosenErrand,
        active,
        navigate(start, { id: errand, missionId: quest, type: "thread" }),
        questThreads,
      ),
    ).toBe(chosenErrand);
  });

  it("names a quest's outpost from the mission list, the Borderlands for a quest with none", () => {
    expect(questOutpostOf({ workspaceId: "outpost", workspaceName: "Outpost" })).toEqual(outpost);
    expect(questOutpostOf({ workspaceId: null, workspaceName: null })).toEqual(borderlands);
    expect(questOutpostOf(null)).toBeNull();
  });

  it("clears the previous Realm's Outpost and quest selection when switching Realms on the same host", () => {
    const workRealm = RealmId.make("work");
    const listed = {
      missions: [
        { id: quest, realmId: defaultRealmId, workspaceId: "outpost", workspaceName: "Outpost" },
        { id: other, realmId: workRealm, workspaceId: "work-outpost", workspaceName: "Work Outpost" },
      ],
      workspaces: [
        { id: "outpost", realmId: defaultRealmId },
        { id: "work-outpost", realmId: workRealm },
      ],
    };

    const iskiosActive = realmActiveOf(listed, defaultRealmId);
    expect(reconcileSelection(chosenErrand, iskiosActive, start)).toBe(chosenErrand);

    // Switching to Work filters the host list to Work's items so Iskios's Outpost selection drops.
    const workActive = realmActiveOf(listed, workRealm);
    expect(workActive.workspaces.map((workspace) => workspace.id)).toEqual(["work-outpost"]);
    expect(workActive.missions.map((mission) => mission.id)).toEqual([other]);
    expect(reconcileSelection(chosenErrand, workActive, start)).toEqual(emptySelection);

    // Even when Iskios's quest was still open in location, looking up its Outpost in Work cannot resurrect Iskios's Outpost.
    const openIskiosQuest = navigate(start, { id: quest, type: "quest" });
    const crossRealmQuestOutpost = questOutpostOf(
      workActive.missions.find((mission) => mission.id === openIskiosQuest.openMission) ?? null,
    );
    expect(crossRealmQuestOutpost).toBeNull();
    const followed = selectionOf(chosenErrand, openIskiosQuest, crossRealmQuestOutpost);
    expect(reconcileSelection(followed, workActive, openIskiosQuest)).toEqual(emptySelection);
  });
});

describe("drawing the bar's tabs", () => {
  it("draws crossed swords and the errand list's branches while no quest or errand is open", () => {
    expect(barIconsOf(emptySelection)).toEqual({ errands: "errands", quests: "swords" });
    expect(barIconsOf(chosenOutpost)).toEqual({ errands: "errands", quests: "swords" });
  });

  it("draws the quest's single sword once a quest is chosen, and keeps the errand list's branches until an errand is", () => {
    expect(barIconsOf(chosenQuest)).toEqual({ errands: "errands", quests: "sword" });
  });

  it("draws the errand's single branch once an errand is chosen", () => {
    expect(barIconsOf(chosenErrand)).toEqual({ errands: "errand", quests: "sword" });
  });
});

describe("tapping a bar tab", () => {
  it("shows the choice the tab holds, as the event that lands in its chat", () => {
    expect(tappedTabOf("outposts", chosenOutpost)).toEqual({
      event: { listing: outpost, type: "channel" },
      kind: "navigate",
    });
    expect(tappedTabOf("outposts", { ...chosenOutpost, outpost: borderlands })).toEqual({
      event: { listing: null, type: "channel" },
      kind: "navigate",
    });
    expect(tappedTabOf("quests", chosenQuest)).toEqual({
      event: { id: null, missionId: quest, type: "thread" },
      kind: "navigate",
    });
    expect(tappedTabOf("errands", chosenErrand)).toEqual({
      event: { id: errand, missionId: quest, type: "thread" },
      kind: "navigate",
    });
  });

  it("opens the sheet that makes the choice while there is none", () => {
    expect(tappedTabOf("outposts", emptySelection)).toEqual({ choice: "outpost", kind: "choose" });
    expect(tappedTabOf("quests", chosenOutpost)).toEqual({ choice: "quest", kind: "choose" });
    expect(tappedTabOf("errands", chosenQuest)).toEqual({ choice: "errand", kind: "choose" });
  });

  it("dismisses an open sheet without navigating when tapping the tab already on show", () => {
    expect(tappedTabOf("outposts", chosenOutpost, "outposts")).toEqual({ kind: "dismiss" });
    expect(tappedTabOf("quests", chosenQuest, "quests")).toEqual({ kind: "dismiss" });
    expect(tappedTabOf("errands", chosenErrand, "errands")).toEqual({ kind: "dismiss" });
  });
});

describe("holding a bar tab", () => {
  it("opens the sheet of what the tab stands for, to change the choice", () => {
    expect(heldChoiceOf("outposts", chosenErrand)).toBe("outpost");
    expect(heldChoiceOf("quests", chosenErrand)).toBe("quest");
    expect(heldChoiceOf("errands", chosenErrand)).toBe("errand");
  });

  it("asks for the parent first when it is not chosen", () => {
    expect(heldChoiceOf("quests", emptySelection)).toBe("outpost");
    expect(heldChoiceOf("errands", emptySelection)).toBe("outpost");
    expect(heldChoiceOf("errands", chosenOutpost)).toBe("quest");
  });
});

describe("choosing in a sheet", () => {
  it("lands in the chat of what was chosen", () => {
    expect(chosenEventOf({ kind: "outpost", outpost }, chosenQuest)).toEqual({ listing: outpost, type: "channel" });
    expect(chosenEventOf({ kind: "outpost", outpost: borderlands }, chosenQuest)).toEqual({
      listing: null,
      type: "channel",
    });
    expect(chosenEventOf({ id: other, kind: "quest" }, chosenOutpost)).toEqual({
      id: null,
      missionId: other,
      type: "thread",
    });
    expect(chosenEventOf({ id: errand, kind: "errand" }, chosenQuest)).toEqual({
      id: errand,
      missionId: quest,
      type: "thread",
    });
  });

  it("opens no errand while no quest is chosen", () => {
    expect(chosenEventOf({ id: errand, kind: "errand" }, chosenOutpost)).toBeNull();
  });
});
