import { describe, expect, it } from "vitest";
import { narrowBelow, tripleFrom } from "../../src/foundation/windowWidths";
import {
  type ColumnKind,
  type ColumnPlan,
  type ColumnPlanInput,
  columnPlanOf,
  type FoldableColumn,
  minColumnWidth,
  minDockedSidebarWidth,
} from "../../src/shell/columns";
import { presentColumnsOf } from "../../src/shell/columns/columnPlan";

// The exhaustive loop of the column plan: every width and owner choice at once, apart from the exact cases
// columnPlan.test.ts holds, so each file stays within the size limit.

/** How many columns fit at a width: three from 1170 px, two below. */
const slotsOf = (windowWidth: number): number => (windowWidth >= tripleFrom ? 3 : 2);

describe("columnPlanOf over every width and choice", () => {
  const gaps = [0, 4, 6, 8, 10, 14, 20];
  const foldSets: ReadonlyArray<ReadonlyArray<FoldableColumn>> = [[], ["channel"], ["quest"], ["channel", "quest"]];
  const expandedChoices: ReadonlyArray<ColumnKind | null> = [null, "channel", "quest", "errand"];

  /** What is wrong with a plan, or null when it keeps every invariant. */
  const problemOf = (input: ColumnPlanInput, plan: ColumnPlan): string | null => {
    const shownKinds = plan.columns.map((column) => column.kind);
    const present = presentColumnsOf(input);
    if (plan.columns.length < 1) return "no column shows";
    if (plan.columns.some((column) => column.width < minColumnWidth)) return "a column is under 380 px";
    if (shownKinds.length > slotsOf(input.windowWidth)) return "more columns than the width holds";
    const chromeCount = plan.columns.length + 1 + (plan.sidebar === "docked" ? 1 : 0);
    const used = plan.columns.reduce((sum, column) => sum + column.width, 0) + plan.gap * chromeCount;
    if (used + plan.sidebarWidth !== input.windowWidth) return "the widths do not add up to the window";
    const accountedFor = [...shownKinds, ...plan.away];
    const listsMatch = accountedFor.length === present.length && present.every((kind) => accountedFor.includes(kind));
    if (!listsMatch) return "shown and away are not the present columns";
    return null;
  };

  it("keeps every plan within the invariants for each width, gap, sidebar, flag, fold, last panel and expansion", () => {
    const problems: string[] = [];
    for (let windowWidth = narrowBelow; windowWidth <= 2200; windowWidth++) {
      for (const islandGap of gaps) {
        for (let sidebarWidth = minDockedSidebarWidth; sidebarWidth <= 600; sidebarWidth += 20) {
          for (const isSidebarShownDocked of [true, false]) {
            for (const isQuestPanelShown of [true, false]) {
              for (const isErrandPanelOpen of [true, false]) {
                for (const foldedColumns of foldSets) {
                  for (const lastPanel of ["quest", "errand"] as const) {
                    for (const expanded of expandedChoices) {
                      const input: ColumnPlanInput = {
                        expanded,
                        foldedColumns,
                        isErrandPanelOpen,
                        islandGap,
                        isQuestPanelShown,
                        isSidebarShownDocked,
                        lastPanel,
                        sidebarWidth,
                        windowWidth,
                      };
                      const problem = problemOf(input, columnPlanOf(input));
                      if (problem !== null && problems.length < 20) {
                        problems.push(`${problem}: ${JSON.stringify(input)}`);
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    expect(problems).toEqual([]);
  }, 60_000);
});
