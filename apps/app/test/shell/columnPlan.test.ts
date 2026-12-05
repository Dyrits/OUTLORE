import { describe, expect, it } from "vitest";
import {
  type ColumnKind,
  type ColumnPlan,
  type ColumnPlanInput,
  columnPlanOf,
  minDockedSidebarWidth,
} from "../../src/shell/columns";
import { presentColumnsOf } from "../../src/shell/columns/columnPlan";

// The owner's usual choices; each case changes only what its row names.
const usual: ColumnPlanInput = {
  expanded: null,
  foldedColumns: [],
  isErrandPanelOpen: true,
  islandGap: 10,
  isQuestPanelShown: true,
  isSidebarShownDocked: true,
  lastPanel: "quest",
  sidebarWidth: 288,
  windowWidth: 1200,
};

const planWith = (changes: Partial<ColumnPlanInput>): ColumnPlan => columnPlanOf({ ...usual, ...changes });

/** The shown columns with their widths, from the left. */
const widthsOf = (plan: ColumnPlan): Array<[ColumnKind, number]> =>
  plan.columns.map((column): [ColumnKind, number] => [column.kind, column.width]);

describe("presentColumnsOf", () => {
  it("lists the channel alone while the quest panel is closed, even with the errand panel open", () => {
    expect(presentColumnsOf({ isErrandPanelOpen: true, isQuestPanelShown: false })).toEqual(["channel"]);
  });

  it("lists the channel, quest and errand columns when both panels are on, from the left", () => {
    expect(presentColumnsOf({ isErrandPanelOpen: true, isQuestPanelShown: true })).toEqual([
      "channel",
      "quest",
      "errand",
    ]);
  });
});

describe("columnPlanOf widths", () => {
  it("tucks the sidebar at 1200 px and splits the room 386, 386 and 388 px beside a 10 px gap", () => {
    const plan = planWith({ islandGap: 10, windowWidth: 1200 });
    expect(plan.sidebar).toBe("tucked");
    expect(plan.sidebarWidth).toBe(0);
    expect(plan.gap).toBe(10);
    expect(widthsOf(plan)).toEqual([
      ["channel", 386],
      ["quest", 386],
      ["errand", 388],
    ]);
    expect(plan.away).toEqual([]);
  });

  it("narrows a 20 px gap to 15 px at 1200 px, so three columns stay 380 px each", () => {
    const plan = planWith({ islandGap: 20, windowWidth: 1200 });
    expect(plan.gap).toBe(15);
    expect(widthsOf(plan)).toEqual([
      ["channel", 380],
      ["quest", 380],
      ["errand", 380],
    ]);
  });

  it("docks the sidebar at its 240 px least width at 1400 px, with a 4 px gap and 380 px columns", () => {
    const plan = planWith({ islandGap: 10, windowWidth: 1400 });
    expect(plan.sidebar).toBe("docked");
    expect(plan.sidebarWidth).toBe(minDockedSidebarWidth);
    expect(plan.gap).toBe(4);
    expect(widthsOf(plan)).toEqual([
      ["channel", 380],
      ["quest", 380],
      ["errand", 380],
    ]);
  });

  it("docks the sidebar at 260 px at 1400 px when the layout is Flat, so the gap is 0", () => {
    const plan = planWith({ islandGap: 0, windowWidth: 1400 });
    expect(plan.sidebar).toBe("docked");
    expect(plan.sidebarWidth).toBe(260);
    expect(plan.gap).toBe(0);
    expect(widthsOf(plan)).toEqual([
      ["channel", 380],
      ["quest", 380],
      ["errand", 380],
    ]);
  });

  it("tucks a sidebar the owner hid at 1440 px and splits the room 466, 466 and 468 px", () => {
    const plan = planWith({ islandGap: 10, isSidebarShownDocked: false, windowWidth: 1440 });
    expect(plan.sidebar).toBe("tucked");
    expect(plan.gap).toBe(10);
    expect(widthsOf(plan)).toEqual([
      ["channel", 466],
      ["quest", 466],
      ["errand", 468],
    ]);
  });

  it("gives the channel and the errand column 485 px each at 1000 px, the errand column brought back last", () => {
    const plan = planWith({ islandGap: 10, lastPanel: "errand", windowWidth: 1000 });
    expect(widthsOf(plan)).toEqual([
      ["channel", 485],
      ["errand", 485],
    ]);
    expect(plan.away).toEqual(["quest"]);
  });

  it("gives the channel and the quest column 485 px each at 1000 px, the quest panel brought back last", () => {
    const plan = planWith({ islandGap: 10, windowWidth: 1000 });
    expect(widthsOf(plan)).toEqual([
      ["channel", 485],
      ["quest", 485],
    ]);
    expect(plan.away).toEqual(["errand"]);
  });

  it("shows the channel and the quest column at 380 px each at 820 px, with a 20 px gap", () => {
    const plan = planWith({ islandGap: 20, windowWidth: 820 });
    expect(plan.gap).toBe(20);
    expect(widthsOf(plan)).toEqual([
      ["channel", 380],
      ["quest", 380],
    ]);
    expect(plan.away).toEqual(["errand"]);
  });
});

describe("columnPlanOf folds", () => {
  it("gives the quest and errand columns 585 px each at 1200 px when the channel is folded", () => {
    const plan = planWith({ foldedColumns: ["channel"] });
    expect(widthsOf(plan)).toEqual([
      ["quest", 585],
      ["errand", 585],
    ]);
    expect(plan.away).toEqual(["channel"]);
  });

  it("gives the channel and the errand column 585 px each at 1200 px when the quest panel is folded", () => {
    const plan = planWith({ foldedColumns: ["quest"] });
    expect(widthsOf(plan)).toEqual([
      ["channel", 585],
      ["errand", 585],
    ]);
    expect(plan.away).toEqual(["quest"]);
  });

  it("gives the quest and errand columns 485 px each at 1000 px when the channel is folded", () => {
    const plan = planWith({ foldedColumns: ["channel"], windowWidth: 1000 });
    expect(widthsOf(plan)).toEqual([
      ["quest", 485],
      ["errand", 485],
    ]);
    expect(plan.away).toEqual(["channel"]);
  });

  it("gives the errand column the whole 1180 px when the channel and the quest panel are both folded", () => {
    const plan = planWith({ foldedColumns: ["channel", "quest"] });
    expect(widthsOf(plan)).toEqual([["errand", 1180]]);
    expect(plan.away).toEqual(["channel", "quest"]);
  });

  it("gives the quest column the whole 1180 px when both are folded and the errand panel is closed", () => {
    const plan = planWith({ foldedColumns: ["channel", "quest"], isErrandPanelOpen: false });
    expect(widthsOf(plan)).toEqual([["quest", 1180]]);
    expect(plan.away).toEqual(["channel"]);
  });

  it("shows a folded channel alone at 1180 px when the quest panel is closed, since one column always shows", () => {
    const plan = planWith({ foldedColumns: ["channel"], isQuestPanelShown: false });
    expect(widthsOf(plan)).toEqual([["channel", 1180]]);
    expect(plan.away).toEqual([]);
  });
});

describe("columnPlanOf weights", () => {
  it("scales the stored widths to the room, keeping their proportion, none under 380 px", () => {
    const plan = planWith({ weights: { channel: 600, quest: 400 } });
    // The errand column takes the mean of the stored ones, 500, before the room scales the three.
    expect(widthsOf(plan)).toEqual([
      ["channel", 400],
      ["quest", 380],
      ["errand", 380],
    ]);
  });

  it("keeps the stored widths through a fold, the folded column out of the room", () => {
    const plan = planWith({ foldedColumns: ["channel"], weights: { channel: 700, quest: 500 } });
    // The quest keeps its stored 500 px and the errand column takes the mean of the stored ones, 600, over 1170 px.
    expect(widthsOf(plan)).toEqual([
      ["quest", 531],
      ["errand", 639],
    ]);
    expect(plan.away).toEqual(["channel"]);
  });
});

describe("columnPlanOf thresholds", () => {
  it("fits the third column only from 1170 px, the errand panel giving way below it", () => {
    expect(planWith({ windowWidth: 1169 }).columns.map((column) => column.kind)).toEqual(["channel", "quest"]);
    expect(planWith({ windowWidth: 1170 }).columns.map((column) => column.kind)).toEqual([
      "channel",
      "quest",
      "errand",
    ]);
  });

  it("docks the sidebar only from 1400 px", () => {
    expect(planWith({ windowWidth: 1399 }).sidebar).toBe("tucked");
    expect(planWith({ windowWidth: 1399 }).sidebarWidth).toBe(0);
    expect(planWith({ windowWidth: 1400 }).sidebar).toBe("docked");
    expect(planWith({ windowWidth: 1400 }).sidebarWidth).toBe(minDockedSidebarWidth);
  });
});

describe("columnPlanOf expand", () => {
  it("shows only the expanded errand column at 1440 px, docked beside a 280 px sidebar with a 4 px gap", () => {
    const plan = planWith({ expanded: "errand", islandGap: 10, windowWidth: 1440 });
    expect(plan.sidebar).toBe("docked");
    expect(plan.sidebarWidth).toBe(280);
    expect(plan.gap).toBe(4);
    expect(widthsOf(plan)).toEqual([["errand", 1148]]);
    expect(plan.away).toEqual(["channel", "quest"]);
  });

  it("shows only the expanded channel at 1000 px, tucked, with the sidebar left as it is", () => {
    const plan = planWith({ expanded: "channel", islandGap: 10, windowWidth: 1000 });
    expect(plan.sidebar).toBe("tucked");
    expect(widthsOf(plan)).toEqual([["channel", 980]]);
    expect(plan.away).toEqual(["quest", "errand"]);
  });

  it("ignores an expanded errand column when the errand panel is closed, splitting the room 585 px each", () => {
    const plan = planWith({ expanded: "errand", isErrandPanelOpen: false });
    expect(widthsOf(plan)).toEqual([
      ["channel", 585],
      ["quest", 585],
    ]);
    expect(plan.away).toEqual([]);
  });
});
