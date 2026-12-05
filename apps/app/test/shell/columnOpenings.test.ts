import { ThreadId } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { openingChangeOf, revealedColumnsOf } from "../../src/shell/columns/columnHostRules";
import { closedColumn, foldedColumn, initialColumnState } from "../../src/shell/columns/columnState";

// What each opening the window makes does to the columns (realm-workspaces, tasks 06 and 07, review fix A).

const errandOne = ThreadId.make("errand-one");
const errandTwo = ThreadId.make("errand-two");
const nothing = { isErrandOpened: false, isQuestOpened: false };

describe("what each opening does to the columns", () => {
  it("names an errand the window opened, and a quest by the count it raises", () => {
    const before = { errandOpenCount: 1, openCount: 3, openThread: errandOne };
    expect(openingChangeOf(before, { ...before, openCount: 4 })).toEqual({
      isErrandOpened: false,
      isQuestOpened: true,
    });
    expect(openingChangeOf(before, { errandOpenCount: 2, openCount: 3, openThread: errandTwo })).toEqual({
      isErrandOpened: true,
      isQuestOpened: false,
    });
    // An errand that closes, and a quest switch that keeps the errand, are not openings.
    expect(openingChangeOf(before, { ...before, openThread: null })).toEqual(nothing);
    expect(openingChangeOf(before, before)).toEqual(nothing);
  });

  it("names an errand opened again while it is already the open one", () => {
    const before = { errandOpenCount: 1, openCount: 3, openThread: errandOne };
    expect(openingChangeOf(before, { ...before, errandOpenCount: 2 })).toEqual({
      isErrandOpened: true,
      isQuestOpened: false,
    });
    // Naming no errand (the errand list) raises nothing and opens nothing.
    expect(openingChangeOf(before, { errandOpenCount: 1, openCount: 3, openThread: null })).toEqual(nothing);
  });

  it("brings the quest panel back unfolded when a quest opens", () => {
    const folded = foldedColumn(closedColumn(initialColumnState, "quest"), "quest");
    const state = revealedColumnsOf(folded, { isErrandOpened: false, isQuestOpened: true });
    expect(state.isQuestPanelShown).toBe(true);
    expect(state.foldedColumns).toEqual([]);
  });

  it("brings the errand panel, and the quest panel with it, when an errand opens, a folded quest staying folded", () => {
    const folded = foldedColumn(closedColumn(initialColumnState, "errand"), "quest");
    const state = revealedColumnsOf(folded, { isErrandOpened: true, isQuestOpened: false });
    expect(state.isErrandPanelOpen).toBe(true);
    expect(state.isQuestPanelShown).toBe(true);
    expect(state.foldedColumns).toEqual(["quest"]);
    expect(state.lastPanel).toBe("errand");
  });

  it("keeps the state when the window opened nothing", () => {
    const state = foldedColumn(initialColumnState, "channel");
    expect(revealedColumnsOf(state, nothing)).toBe(state);
  });
});
