import { describe, expect, it } from "vitest";
import type { ColumnKind, FoldableColumn } from "../../src/shell/columns";
import { presentColumnsOf } from "../../src/shell/columns/columnPlan";
import {
  type ColumnState,
  closedColumn,
  expandedColumn,
  foldedColumn,
  initialColumnState,
  revealedColumn,
  settledColumns,
  toggledColumn,
  unexpandedColumns,
} from "../../src/shell/columns/columnState";

/** The initial state with only what a case names changed. */
const stateWith = (changes: Partial<ColumnState>): ColumnState => ({ ...initialColumnState, ...changes });

/** Checks a whole state by what differs from the initial one. */
const expectState = (state: ColumnState, changes: Partial<ColumnState>): void => {
  expect(state).toStrictEqual({ ...initialColumnState, ...changes });
};

describe("revealing a column", () => {
  it("brings the errand panel back with the quest panel when the quest panel is closed", () => {
    const next = revealedColumn(stateWith({ isQuestPanelShown: false }), "errand");
    expectState(next, { isErrandPanelOpen: true, lastPanel: "errand" });
  });

  it("leaves a folded quest folded when the errand panel comes back", () => {
    const next = revealedColumn(stateWith({ foldedColumns: ["quest"] }), "errand");
    expectState(next, { foldedColumns: ["quest"], isErrandPanelOpen: true, lastPanel: "errand" });
  });

  it("unfolds a folded channel and leaves the last panel as it was", () => {
    const next = revealedColumn(stateWith({ foldedColumns: ["channel"], lastPanel: "errand" }), "channel");
    expectState(next, { lastPanel: "errand" });
  });
});

describe("closing a panel", () => {
  it("brings a folded channel back when the quest panel closes beside an open errand panel", () => {
    const open = stateWith({ foldedColumns: ["channel"], isErrandPanelOpen: true });
    expectState(closedColumn(open, "quest"), { isErrandPanelOpen: true, isQuestPanelShown: false });
  });

  it("leaves only the channel folded when the errand panel closes with both folded", () => {
    const bothFolded = stateWith({ foldedColumns: ["channel", "quest"], isErrandPanelOpen: true });
    expectState(closedColumn(bothFolded, "errand"), { foldedColumns: ["channel"] });
  });

  it("unfolds the quest panel it closes", () => {
    expectState(closedColumn(stateWith({ foldedColumns: ["quest"] }), "quest"), { isQuestPanelShown: false });
  });
});

describe("folding a column", () => {
  it("closes the errand panel as closing it does", () => {
    const open = stateWith({ foldedColumns: ["channel"], isErrandPanelOpen: true, lastPanel: "errand" });
    expect(foldedColumn(open, "errand")).toStrictEqual(closedColumn(open, "errand"));
    expectState(foldedColumn(open, "errand"), { foldedColumns: ["channel"] });
  });

  it("brings the quest back when folding the channel would leave no column", () => {
    const questFolded = stateWith({ foldedColumns: ["quest"] });
    expectState(foldedColumn(questFolded, "channel"), { foldedColumns: ["channel"] });
  });

  it("leaves the errand panel open when the quest folds", () => {
    const next = foldedColumn(stateWith({ isErrandPanelOpen: true }), "quest");
    expectState(next, { foldedColumns: ["quest"], isErrandPanelOpen: true });
  });

  it("lists a column once, however often it is folded", () => {
    expect(foldedColumn(foldedColumn(initialColumnState, "quest"), "quest").foldedColumns).toEqual(["quest"]);
  });
});

describe("expanding a column", () => {
  // The errand panel open, with the quest the panel brought back last.
  const open = stateWith({ isErrandPanelOpen: true });
  const expanded = expandedColumn(open, "errand");

  it("makes the expanded panel the one brought back last", () => {
    expectState(expanded, { expanded: "errand", isErrandPanelOpen: true, lastPanel: "errand" });
  });

  it("is undone by revealing a column", () => {
    expect(revealedColumn(expanded, "channel").expanded).toBeNull();
  });

  it("is undone by closing a column", () => {
    expect(closedColumn(expanded, "errand").expanded).toBeNull();
  });

  it("is undone by folding a column", () => {
    expect(foldedColumn(expanded, "quest").expanded).toBeNull();
  });

  it("is undone by unexpandedColumns", () => {
    expectState(unexpandedColumns(expanded), { isErrandPanelOpen: true, lastPanel: "errand" });
  });

  it("ends the expand and keeps the other folds when a notch brings a column back", () => {
    const folded = stateWith({ foldedColumns: ["channel", "quest"], isErrandPanelOpen: true });
    expectState(revealedColumn(expandedColumn(folded, "errand"), "channel"), {
      foldedColumns: ["quest"],
      isErrandPanelOpen: true,
      lastPanel: "errand",
    });
  });

  it("leaves the folds as they are", () => {
    const folded = stateWith({ foldedColumns: ["channel"], isErrandPanelOpen: true });
    expectState(expandedColumn(folded, "quest"), {
      expanded: "quest",
      foldedColumns: ["channel"],
      isErrandPanelOpen: true,
    });
  });

  it("leaves the last panel as it was when the channel is expanded", () => {
    const lastErrand = stateWith({ isErrandPanelOpen: true, lastPanel: "errand" });
    expectState(expandedColumn(lastErrand, "channel"), {
      expanded: "channel",
      isErrandPanelOpen: true,
      lastPanel: "errand",
    });
  });

  it("leaves a folded column folded, so that nothing is expanded", () => {
    const next = expandedColumn(stateWith({ foldedColumns: ["channel"] }), "channel");
    expectState(next, { foldedColumns: ["channel"] });
  });
});

describe("toggling a panel", () => {
  it("closes the errand panel while the errand column is shown", () => {
    const open = stateWith({ isErrandPanelOpen: true, lastPanel: "errand" });
    expect(toggledColumn(open, "errand", true)).toStrictEqual(initialColumnState);
  });

  it("brings the errand panel back while the errand column is away", () => {
    expectState(toggledColumn(initialColumnState, "errand", false), { isErrandPanelOpen: true, lastPanel: "errand" });
  });

  it("brings a folded quest panel back unfolded", () => {
    expect(toggledColumn(stateWith({ foldedColumns: ["quest"] }), "quest", false)).toStrictEqual(initialColumnState);
  });

  it("closes a shown quest panel and leaves the errand panel open", () => {
    expectState(toggledColumn(stateWith({ isErrandPanelOpen: true }), "quest", true), {
      isErrandPanelOpen: true,
      isQuestPanelShown: false,
    });
  });
});

describe("settling the state", () => {
  it("brings the last column on back when every column on is folded", () => {
    expectState(settledColumns(stateWith({ foldedColumns: ["channel", "quest"] })), { foldedColumns: ["channel"] });
    expectState(settledColumns(stateWith({ foldedColumns: ["channel"], isQuestPanelShown: false })), {
      isQuestPanelShown: false,
    });
  });

  it("keeps every fold while the errand panel is open", () => {
    const folded = stateWith({ expanded: "errand", foldedColumns: ["channel", "quest"], isErrandPanelOpen: true });
    expect(settledColumns(folded)).toStrictEqual(folded);
  });

  it("drops an expanded column that is not on or is folded", () => {
    expect(settledColumns(stateWith({ expanded: "errand" })).expanded).toBeNull();
    expect(settledColumns(stateWith({ expanded: "channel", foldedColumns: ["channel"] })).expanded).toBeNull();
  });
});

describe("the state after any gesture", () => {
  it("rests as it is, with one column on unfolded, from whatever state it starts", () => {
    const foldSets: ReadonlyArray<ReadonlyArray<FoldableColumn>> = [[], ["channel"], ["quest"], ["channel", "quest"]];
    const kinds: ReadonlyArray<ColumnKind> = ["channel", "quest", "errand"];
    const panels: ReadonlyArray<"quest" | "errand"> = ["quest", "errand"];
    const isOneUnfolded = (state: ColumnState): boolean =>
      presentColumnsOf(state).some((kind) => !state.foldedColumns.some((folded) => folded === kind));
    const unsettled: string[] = [];
    for (const isQuestPanelShown of [true, false]) {
      for (const isErrandPanelOpen of [true, false]) {
        for (const foldedColumns of foldSets) {
          for (const lastPanel of panels) {
            for (const expanded of [null, ...kinds] as const) {
              const state: ColumnState = { expanded, foldedColumns, isErrandPanelOpen, isQuestPanelShown, lastPanel };
              const results: ReadonlyArray<[string, ColumnState]> = [
                ["settledColumns", settledColumns(state)],
                ["unexpandedColumns", unexpandedColumns(state)],
                ...kinds.flatMap(
                  (kind): ReadonlyArray<[string, ColumnState]> => [
                    [`revealedColumn(${kind})`, revealedColumn(state, kind)],
                    [`foldedColumn(${kind})`, foldedColumn(state, kind)],
                    [`expandedColumn(${kind})`, expandedColumn(state, kind)],
                  ],
                ),
                ...panels.flatMap(
                  (panel): ReadonlyArray<[string, ColumnState]> => [
                    [`closedColumn(${panel})`, closedColumn(state, panel)],
                    [`toggledColumn(${panel}, true)`, toggledColumn(state, panel, true)],
                    [`toggledColumn(${panel}, false)`, toggledColumn(state, panel, false)],
                  ],
                ),
              ];
              for (const [gesture, next] of results) {
                // A state at rest does not change when it is settled again.
                const isSettled = JSON.stringify(settledColumns(next)) === JSON.stringify(next);
                if (!isSettled || !isOneUnfolded(next)) unsettled.push(`${gesture} from ${JSON.stringify(state)}`);
              }
            }
          }
        }
      }
    }
    expect(unsettled).toEqual([]);
  });
});
