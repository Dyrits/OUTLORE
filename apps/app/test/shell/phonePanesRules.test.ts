import { ThreadSummary } from "@outlore/contracts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { type Arrangement, leafOf, type SavedArrangement } from "../../src/shell/arrangement";
import { openPane, replacePane } from "../../src/shell/arrangement/arrangement";
import { channelId } from "../../src/shell/arrangement/paneIds";
import { chosenPaneSavedOf, paneMemoryOf, paneRowsOf, shownPaneSavedOf } from "../../src/shell/phonePanesRules";

const savedOf = (panes: readonly string[], recency: readonly string[] = panes): SavedArrangement => {
  let arrangement: Arrangement = leafOf(panes[0] ?? "a");
  panes.slice(1).forEach((paneId, index) => {
    arrangement = openPane(arrangement, panes[index] ?? paneId, paneId);
  });
  return { arrangement, folded: [], openedAt: 1, recency, updatedAt: 1 };
};

const thread = (id: string, title: string) =>
  Schema.decodeUnknownSync(ThreadSummary)({
    depth: 1,
    harness: "claude",
    id,
    isAside: false,
    isOpenedByAgent: false,
    lastActivityAt: 0,
    lastExchange: { owner: null, reply: null },
    model: "default",
    openedAt: 0,
    parentId: "root",
    shownState: "Underway",
    state: "Underway",
    title,
    waitingCount: 0,
  });

describe("deciding what a quest's saved Arrangement opens", () => {
  it("opens the quest as the location says when nothing is saved or the quest's own pane is saved", () => {
    expect(paneMemoryOf(null, "root")).toEqual({ kind: "none" });
    expect(paneMemoryOf(savedOf(["root"]), "root")).toEqual({ kind: "none" });
  });

  it("restores the one pane the owner left, when it is not the quest's own", () => {
    expect(paneMemoryOf(savedOf(["errand-2"]), "root")).toEqual({ kind: "restore", paneId: "errand-2" });
  });

  it("lists several panes in a sheet, in the tree's left-to-right order", () => {
    const saved = savedOf(["root", "errand-1", "errand-2"]);
    expect(paneMemoryOf(saved, "root")).toEqual({
      kind: "sheet",
      panes: ["root", "errand-1", "errand-2"],
    });
  });
});

describe("keeping the record behind the one pane the phone shows", () => {
  it("writes the shown pane as the whole record while no split is saved", () => {
    expect(shownPaneSavedOf(null, "errand-1")).toEqual({
      arrangement: leafOf("errand-1"),
      folded: [],
      recency: ["errand-1"],
    });
    expect(shownPaneSavedOf(savedOf(["root"]), "errand-1")).toEqual({
      arrangement: leafOf("errand-1"),
      folded: [],
      recency: ["errand-1"],
    });
  });

  it("never collapses a saved split, whose panes the sheet lists again", () => {
    expect(shownPaneSavedOf(savedOf(["root", "errand-1"]), "errand-1")).toBeNull();
  });

  it("keeps the tree and folds after a sheet choice, making the chosen pane the most recently used", () => {
    const saved = savedOf(["root", "errand-1"], ["root", "errand-1"]);
    expect(chosenPaneSavedOf(saved, "errand-1")).toEqual({
      arrangement: saved.arrangement,
      folded: [],
      recency: ["root", "errand-1"],
    });
  });

  it("lists the panes oldest first, so the chosen pane ends the recency", () => {
    const saved = savedOf(["root", "errand-1", "errand-2"], ["errand-2", "root", "errand-1"]);
    expect(chosenPaneSavedOf(saved, "errand-2").recency).toEqual(["root", "errand-1", "errand-2"]);
  });

  it("does not count the desktop's channel pane as a split when recording the shown pane", () => {
    expect(shownPaneSavedOf(savedOf([channelId, "root"]), "errand-1")).not.toBeNull();
    expect(shownPaneSavedOf(savedOf([channelId, "root", "errand-1"]), "errand-1")).toBeNull();
  });

  it("changes only the quest's pane beside the desktop's channel, keeping the split and the channel's fold", () => {
    const saved = { ...savedOf([channelId, "root"], ["root", channelId]), folded: [channelId] };
    expect(shownPaneSavedOf(saved, "errand-1")).toEqual({
      arrangement: replacePane(saved.arrangement, "root", "errand-1"),
      folded: [channelId],
      recency: [channelId, "errand-1"],
    });
    expect(shownPaneSavedOf(saved, "root")).toEqual({
      arrangement: saved.arrangement,
      folded: [channelId],
      recency: [channelId, "root"],
    });
  });

  it("unfolds the pane it shows beside the desktop's channel", () => {
    const saved = { ...savedOf([channelId, "root"]), folded: ["root"] };
    expect(shownPaneSavedOf(saved, "errand-1")?.folded).toEqual([]);
  });

  it("opens the quest as the location says when only the channel pane sits beside its own pane", () => {
    expect(paneMemoryOf(savedOf([channelId, "root"]), "root")).toEqual({ kind: "none" });
    expect(paneMemoryOf(savedOf([channelId, "errand-1"]), "root")).toEqual({ kind: "restore", paneId: "errand-1" });
  });
});

describe("naming the rows of the panes sheet", () => {
  it("names the quest's pane for the quest and the others for their errands, in tree order", () => {
    const rows = paneRowsOf(["root", "errand-1"], [thread("errand-1", "Changelog")], "root", "Release review");
    expect(rows).toEqual([
      { isQuest: true, key: "root", note: "Quest", paneId: "root", state: null, title: "Release review" },
      {
        isQuest: false,
        key: "errand-1",
        note: "Errand",
        paneId: "errand-1",
        state: "Underway",
        title: "Changelog",
      },
    ]);
  });
});
