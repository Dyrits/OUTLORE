import { MissionId, ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import {
  channelTabOf,
  columnStateOfView,
  openedColumnsOf,
  questTabOf,
  restoredErrandOf,
  restoredQuestOf,
  savedViewOf,
} from "../../src/shell/columns";
import { expandedColumn, foldedColumn, initialColumnState } from "../../src/shell/columns/columnState";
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
    expect(restoredQuestOf(loaded, new Set(["calm"]))).toEqual(calm);
    expect(restoredErrandOf(loaded, calm, new Set(["errand-one"]))).toEqual(errandOne);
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
    expect(restoredQuestOf(loaded, new Set(["busy"]))).toBeNull();
    expect(restoredErrandOf(loaded, calm, new Set(["errand-two"]))).toBeNull();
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
    expect(restoredErrandOf(withBusy, MissionId.make("busy"), new Set(["errand-one"]))).toBeNull();
    expect(restoredErrandOf(withBusy, calm, new Set(["errand-one"]))).toEqual(errandOne);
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
