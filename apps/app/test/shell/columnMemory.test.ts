import { MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  channelTabOf,
  columnStateOfView,
  isOpeningOwnedOf,
  isPressWaitingOf,
  openedColumnsOf,
  questTabOf,
  restoredQuestOf,
  savedViewOf,
  viewToSaveOf,
  type WindowOpening,
} from "../../src/shell/columns";
import { expandedColumn, foldedColumn, initialColumnState } from "../../src/shell/columns/columnState";
import { restoredErrandOf } from "../../src/shell/errandMemory";
import {
  createMemoryViewStorage,
  defaultOutpostView,
  loadOutpostView,
  type Place,
  readErrandPanelOpen,
  rememberErrandPanelOpen,
  saveOutpostView,
} from "../../src/shell/outpostViews";

// What each Outpost reopens, and what is kept of it (realm-workspaces, task 07): the per-Outpost memory over the
// Outpost views store.

const place: Place = { hostKey: "this-computer", outpostId: "outpost-a", realmId: "realm" };
const calm = MissionId.make("calm");
const errandOne = ThreadId.make("errand-one");
const listed = (id: string, workspaceId: string | null) => ({
  id: MissionId.make(id),
  workspaceId: workspaceId === null ? null : WorkspaceId.make(workspaceId),
});

describe("saving and loading a place's view", () => {
  it("reopens the same quest and errand, with the same folded columns and lastPanel, from a fresh store", () => {
    const storage = createMemoryViewStorage();
    const saved = savedViewOf(defaultOutpostView, foldedColumn(initialColumnState, "channel"), {
      channelTab: "Quests",
      errandThreadId: errandOne,
      questId: "calm",
      questTab: "Quest",
    });
    saveOutpostView(place, saved, storage);
    const loaded = loadOutpostView(place, storage);
    expect(loaded).toEqual(saved);
    const columns = columnStateOfView(loaded, true);
    expect(columns.foldedColumns).toEqual(["channel"]);
    expect(columns.isQuestPanelShown).toBe(true);
    expect(columns.lastPanel).toBe("quest");
    expect(restoredQuestOf(loaded, [listed("calm", "outpost-a")], "outpost-a")).toEqual(calm);
    expect(restoredErrandOf(loaded, calm, [{ id: "errand-one" }])).toEqual(errandOne);
  });

  it("keeps whether the errand panel is open as one value for the whole device", () => {
    const storage = createMemoryViewStorage();
    expect(readErrandPanelOpen(storage)).toBe(false);
    rememberErrandPanelOpen(true, storage);
    expect(readErrandPanelOpen(storage)).toBe(true);
    rememberErrandPanelOpen(false, storage);
    expect(readErrandPanelOpen(storage)).toBe(false);
  });

  it("drops a quest or errand that no longer exists, and saves the drop", () => {
    const storage = createMemoryViewStorage();
    const saved = savedViewOf(defaultOutpostView, initialColumnState, {
      channelTab: null,
      errandThreadId: errandOne,
      questId: "calm",
      questTab: null,
    });
    saveOutpostView(place, saved, storage);
    const loaded = loadOutpostView(place, storage);
    expect(restoredQuestOf(loaded, [listed("busy", "outpost-a")], "outpost-a")).toBeNull();
    expect(restoredErrandOf(loaded, calm, [{ id: "errand-two" }])).toBeNull();
    // The quest is dropped from the view once the window shows its list instead: saving what is open writes the drop.
    const withoutQuest = savedViewOf(loaded, initialColumnState, {
      channelTab: null,
      errandThreadId: null,
      questId: null,
      questTab: null,
    });
    saveOutpostView(place, withoutQuest, storage);
    expect(loadOutpostView(place, storage).questId).toBeNull();
  });

  it("loads a saved state with every column folded with one unfolded", () => {
    const bothFolded = { ...defaultOutpostView, foldedColumns: ["channel", "quest"] as const };
    const columns = columnStateOfView(bothFolded, false);
    expect(columns.foldedColumns).toEqual(["channel"]);
    expect(columns.isQuestPanelShown).toBe(true);
  });

  it("loads with nothing expanded, however the place was left", () => {
    const expanded = expandedColumn(initialColumnState, "channel");
    const saved = savedViewOf(defaultOutpostView, expanded, {
      channelTab: null,
      errandThreadId: null,
      questId: null,
      questTab: null,
    });
    expect(columnStateOfView(saved, false).expanded).toBeNull();
  });

  it("keeps each quest's last errand for the next time it is chosen", () => {
    const withCalm = savedViewOf(defaultOutpostView, initialColumnState, {
      channelTab: null,
      errandThreadId: errandOne,
      questId: "calm",
      questTab: null,
    });
    const withBusy = savedViewOf(withCalm, initialColumnState, {
      channelTab: null,
      errandThreadId: null,
      questId: "busy",
      questTab: null,
    });
    expect(withBusy.errandByQuest).toEqual({ calm: "errand-one" });
    expect(restoredErrandOf(withBusy, MissionId.make("busy"), [{ id: "errand-one" }])).toBeNull();
    expect(restoredErrandOf(withBusy, calm, [{ id: "errand-one" }])).toEqual(errandOne);
    expect(restoredErrandOf(withBusy, calm, [{ id: "errand-one", isArchived: true }])).toBeNull();
  });

  it("restores only a tab the pane still shows", () => {
    const saved = savedViewOf(defaultOutpostView, initialColumnState, {
      channelTab: "Outpost",
      errandThreadId: null,
      questId: null,
      questTab: "Errands",
    });
    expect(channelTabOf(saved)).toBe("Outpost");
    expect(questTabOf(saved)).toBe("Errands");
    const retired = { ...saved, channelTab: "Missives?", questTab: "Gone" };
    expect(channelTabOf(retired)).toBeNull();
    expect(questTabOf(retired)).toBeNull();
  });
});

describe("what each opening unfolds", () => {
  it("unfolds the quest column on a quest, keeping the fold the channel was left with", () => {
    const view = { ...defaultOutpostView, foldedColumns: ["channel", "quest"] as const };
    const columns = openedColumnsOf(view, false, "quest");
    expect(columns.foldedColumns).toEqual(["channel"]);
    expect(columns.isQuestPanelShown).toBe(true);
  });

  it("unfolds a folded channel when something points at it, and not when its Outpost is pressed", () => {
    const view = { ...defaultOutpostView, foldedColumns: ["channel"] as const };
    expect(openedColumnsOf(view, true, "channel").foldedColumns).toEqual([]);
    expect(openedColumnsOf(view, true, "outpost").foldedColumns).toEqual(["channel"]);
  });

  it("opens a place with the errand panel as the device left it, however it opens", () => {
    expect(openedColumnsOf(defaultOutpostView, false, "quest").isErrandPanelOpen).toBe(false);
    expect(openedColumnsOf(defaultOutpostView, true, "outpost").isErrandPanelOpen).toBe(true);
  });
});

describe("which quest a press reopens", () => {
  const saved = { ...defaultOutpostView, questId: "calm" };

  it("reopens a saved quest that is listed and still belongs to the pressed Outpost", () => {
    expect(restoredQuestOf(saved, [listed("calm", "outpost-a")], "outpost-a")).toEqual(calm);
  });

  it("drops a quest that was moved to another Outpost, so the press never leaves the Outpost it was made on", () => {
    expect(restoredQuestOf(saved, [listed("calm", "outpost-b")], "outpost-a")).toBeNull();
    expect(restoredQuestOf(saved, [listed("calm", null)], "outpost-a")).toBeNull();
  });

  it("holds the Borderlands to the quests with no Outpost", () => {
    expect(restoredQuestOf(saved, [listed("calm", null)], null)).toEqual(calm);
    expect(restoredQuestOf(saved, [listed("calm", "outpost-a")], null)).toBeNull();
  });

  it("drops a quest the device does not list, and has none to reopen when none was saved", () => {
    expect(restoredQuestOf(saved, [], "outpost-a")).toBeNull();
    expect(restoredQuestOf(defaultOutpostView, [listed("calm", "outpost-a")], "outpost-a")).toBeNull();
  });
});

describe("when a press on an Outpost waits for the quest listing", () => {
  it("waits for a press until the listing has loaded, since a saved quest cannot be told from a vanished one before", () => {
    expect(isPressWaitingOf({ isPointingAtChannel: false }, false)).toBe(true);
    expect(isPressWaitingOf({ isPointingAtChannel: false }, true)).toBe(false);
  });

  it("never waits for a pointer at the channel, which reopens no quest", () => {
    expect(isPressWaitingOf({ isPointingAtChannel: true }, false)).toBe(false);
  });
});

describe("when what the window shows is the place's truth to save", () => {
  const nothingOpen: WindowOpening = { errandOpenCount: 0, missionId: null, openCount: 0, openThread: null };
  const view = { ...defaultOutpostView, errandByQuest: { calm: "errand-one" }, questId: "calm" };
  const open = { channelTab: "Quests", errandThreadId: null, questId: null, questTab: null };

  it("is not, for a place the window opened on with nothing open, until a quest or errand opens or closes", () => {
    expect(isOpeningOwnedOf(nothingOpen, nothingOpen)).toBe(false);
    expect(isOpeningOwnedOf(nothingOpen, { ...nothingOpen, missionId: "calm", openCount: 1 })).toBe(true);
    expect(isOpeningOwnedOf(nothingOpen, { ...nothingOpen, openCount: 1 })).toBe(true);
    expect(isOpeningOwnedOf(nothingOpen, { ...nothingOpen, errandOpenCount: 1 })).toBe(true);
    expect(isOpeningOwnedOf(nothingOpen, { ...nothingOpen, openThread: "errand-one" })).toBe(true);
  });

  it("is, for a place the window arrived at by opening a quest or errand", () => {
    const arrived = { ...nothingOpen, missionId: "calm", openCount: 1 };
    expect(isOpeningOwnedOf(arrived, arrived)).toBe(true);
    expect(isOpeningOwnedOf({ ...nothingOpen, openThread: "errand-one" }, nothingOpen)).toBe(true);
  });

  it("keeps the saved quest and errand while it is not, and saves what the window shows once it is", () => {
    const folded = foldedColumn(initialColumnState, "channel");
    // Folds and tabs are saved either way: only the quest and errand wait.
    expect(viewToSaveOf(view, folded, open, false)).toMatchObject({
      channelTab: "Quests",
      errandByQuest: { calm: "errand-one" },
      foldedColumns: ["channel"],
      questId: "calm",
    });
    expect(viewToSaveOf(view, folded, { ...open, errandThreadId: errandOne, questId: "busy" }, true)).toMatchObject({
      errandByQuest: { busy: "errand-one", calm: "errand-one" },
      questId: "busy",
    });
    expect(viewToSaveOf(view, folded, open, true).questId).toBeNull();
  });

  it("brings the quest back for a press after a restart that saved the place with nothing open", () => {
    const storage = createMemoryViewStorage();
    saveOutpostView(place, view, storage);
    // The restart: the window opens on the channel with nothing open, and the place is saved as it shows.
    const loaded = loadOutpostView(place, storage);
    saveOutpostView(place, viewToSaveOf(loaded, columnStateOfView(loaded, false), open, false), storage);
    expect(restoredQuestOf(loadOutpostView(place, storage), [listed("calm", "outpost-a")], "outpost-a")).toEqual(calm);
  });
});
