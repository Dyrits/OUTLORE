import { describe, expect, it } from "vitest";
import {
  type ColumnFocus,
  columnFocusIdsOf,
  expandIdOf,
  focusForColumn,
  focusPlaceOf,
  hostFocusIdsOf,
  isEscapeForColumns,
  listFocusIdsOf,
  notchIdsOf,
  returnFocusOf,
  rowFocusOf,
  startFocus,
} from "../../src/shell/columns/columnFocus";
import { type ColumnNotchesInput, columnNotchesOf } from "../../src/shell/columns/columnNotches";
import { columnPlanOf } from "../../src/shell/columns/columnPlan";
import {
  type ColumnState,
  closedColumn,
  expandedColumn,
  foldedColumn,
  initialColumnState,
  unexpandedColumns,
} from "../../src/shell/columns/columnState";

const noop = () => {};
const wide = { islandGap: 0, isSidebarShownDocked: false, sidebarWidth: 284, windowWidth: 1600 };
const openErrand: ColumnState = { ...initialColumnState, isErrandPanelOpen: true };
const calmQuest: NonNullable<ColumnNotchesInput["quest"]> = { isRitual: false, state: "Resting", title: "Quest calm" };

/** The notch ids the columns show once a state settles, read as the host draws them. */
const notchIdsAfter = (state: ColumnState, quest: ColumnNotchesInput["quest"] = null): ReadonlyArray<string> => {
  const plan = columnPlanOf({ ...wide, ...state });
  const shown = plan.columns.map((column) => column.kind);
  const notchesAt = columnNotchesOf({
    away: plan.away,
    errands: [],
    gap: plan.gap,
    onErrandList: noop,
    onNewQuest: noop,
    onReveal: noop,
    outpost: { id: "outpost-a", name: "Outpost A" },
    quest,
    quests: [],
    shown,
  });
  return notchIdsOf(notchesAt, shown);
};

describe("where the focus goes after a column folds or closes", () => {
  it("goes to the channel's own notch when the channel folds", () => {
    const folded = foldedColumn(initialColumnState, "channel");
    expect(returnFocusOf("channel", notchIdsAfter(folded))).toEqual({ notch: "column-notch-channel" });
  });

  it("goes to the quest's own notch when the quest folds with the errand shown", () => {
    const folded = foldedColumn(openErrand, "quest");
    expect(returnFocusOf("quest", notchIdsAfter(folded, calmQuest))).toEqual({ notch: "column-notch-quest" });
  });

  it("goes to the Quests notch when the quest folds with the errand closed", () => {
    const folded = foldedColumn(initialColumnState, "quest");
    expect(returnFocusOf("quest", notchIdsAfter(folded))).toEqual({ notch: "list:quests" });
  });

  it("goes to the Errands notch when the errand panel closes beside an open quest", () => {
    const closed = closedColumn(openErrand, "errand");
    expect(returnFocusOf("errand", notchIdsAfter(closed, calmQuest))).toEqual({ notch: "list:errands" });
  });

  it("goes to the channel when no notch brings the errand column back", () => {
    // With the quest column on its list no Errands notch stands, and the errand panel has no button of its own: opening
    // an errand brings it back, so the focus rests on the channel.
    const closed = closedColumn(openErrand, "errand");
    expect(notchIdsAfter(closed)).toEqual([]);
    expect(returnFocusOf("errand", notchIdsAfter(closed))).toEqual({ column: "channel", focus: startFocus });
  });

  it("goes to the channel's own notch, not its hidden frame, when the channel is folded and no notch brings the errand column back", () => {
    // Folding the channel hides its frame (display none), so a request for it reaches no visible control: its notch,
    // which stands on the next column, is the one control that shows it again.
    const closed = closedColumn(foldedColumn(openErrand, "channel"), "errand");
    expect(notchIdsAfter(closed)).toContain("column-notch-channel");
    expect(returnFocusOf("errand", notchIdsAfter(closed))).toEqual({ notch: "column-notch-channel" });
  });

  it("goes to the channel's Quests button when no notch brings the quest column back", () => {
    // Nothing shows a quest once its column is away but the channel's button, and nothing brings a channel back but
    // its own notch.
    expect(returnFocusOf("quest", [])).toEqual({ panelButton: "quest" });
    expect(returnFocusOf("channel", [])).toBeNull();
  });
});

describe("which Escape the columns take", () => {
  it("takes only an Escape that no earlier handler, input, terminal, menu or dialog owns", () => {
    expect(isEscapeForColumns({ isOverlayOpen: false, isTaken: false, isTyping: false })).toBe(true);
    expect(isEscapeForColumns({ isOverlayOpen: true, isTaken: false, isTyping: false })).toBe(false);
    expect(isEscapeForColumns({ isOverlayOpen: false, isTaken: true, isTyping: false })).toBe(false);
    expect(isEscapeForColumns({ isOverlayOpen: false, isTaken: false, isTyping: true })).toBe(false);
  });

  it("ends an Expand with the panels and the folds as they were, so an open quest or errand stays open", () => {
    const folded = foldedColumn(openErrand, "channel");
    const expanded = expandedColumn(folded, "quest");
    expect(unexpandedColumns(expanded)).toEqual({ ...folded, expanded: null });
  });
});

describe("the elements each place offers the focus", () => {
  it("hands a column only a request for its own place", () => {
    const request = { target: { column: "quest" as const, focus: startFocus } };
    expect(focusForColumn(request, "quest")).toBe(request);
    expect(focusForColumn(request, "errand")).toBeNull();
    expect(focusForColumn({ target: { returnOf: "quest" } }, "quest")).toBeNull();
    expect(focusPlaceOf(request)).toBe(startFocus);
    expect(focusPlaceOf({ target: { notch: "list:quests" } })).toBeNull();
    expect(focusPlaceOf(null)).toBeNull();
  });

  it("offers a list the row just left, else its search field, and the search field for a start", () => {
    const row: ColumnFocus = rowFocusOf("calm");
    expect(listFocusIdsOf("quests", row)).toEqual(["panel-list-row-quests-calm", "panel-list-search-quests"]);
    expect(listFocusIdsOf("errands", startFocus)).toEqual(["panel-list-search-errands"]);
  });

  it("offers an open quest or errand its back arrow, else the column's frame, and the frame alone with no quest", () => {
    expect(columnFocusIdsOf("quest", startFocus, "conversation")).toEqual(["back-quest", "column-quest"]);
    expect(columnFocusIdsOf("errand", rowFocusOf("errand-one"), "list")).toEqual([
      "panel-list-row-errands-errand-one",
      "panel-list-search-errands",
    ]);
    expect(columnFocusIdsOf("errand", startFocus, "empty")).toEqual(["column-errand"]);
  });

  it("names the one element the host draws, or the channel's frame, and leaves a panel's column to itself", () => {
    expect(hostFocusIdsOf({ notch: "list:quests" })).toEqual(["list:quests"]);
    expect(hostFocusIdsOf({ expand: "channel" })).toEqual([expandIdOf("channel")]);
    expect(hostFocusIdsOf({ panelButton: "quest" })).toEqual(["panel-quest"]);
    expect(hostFocusIdsOf({ column: "channel", focus: startFocus })).toEqual(["column-channel"]);
    expect(hostFocusIdsOf({ column: "quest", focus: startFocus })).toBeNull();
    expect(hostFocusIdsOf(null)).toBeNull();
  });
});
