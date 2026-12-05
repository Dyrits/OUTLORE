import { act, createElement } from "react";
import { Dimensions } from "react-native";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { chooseSidebarMode } from "../../src/foundation/sidebarPreference";
import { type ColumnPlan, minDockedSidebarWidth } from "../../src/shell/columns/columnPlan";
import { initialColumnState } from "../../src/shell/columns/columnState";
import { useColumnPlan } from "../../src/shell/columns/useColumnPlan";
import { railStore } from "../../src/shell/railStore";
import { createStandInRoot } from "../fixtures/standInRoot";

// The columns plan again when the window's frame hides the docked rail, shows it, or drags its edge (review fix B).
// The probe draws nothing; it runs the plan's hook on the shared rail store.

const columns = { ...initialColumnState, isQuestPanelShown: true };

function PlanProbe({ seen }: { seen: { plan: ColumnPlan | null } }) {
  seen.plan = useColumnPlan({ columns, shares: {} }).plan;
  return null;
}

describe("the columns' plan follows the docked rail", () => {
  const originalWindow = Dimensions.get("window");
  beforeEach(() => {
    Dimensions.set({ window: { ...originalWindow, width: 1800 } });
    chooseSidebarMode("docked");
    railStore.setHidden(false);
    railStore.keepWidth(288);
  });
  afterEach(() => {
    Dimensions.set({ window: originalWindow });
    chooseSidebarMode("overlay");
    railStore.setHidden(false);
    railStore.keepWidth(288);
  });

  it("gives the room back when the rail is hidden, takes it again when shown, and follows its width", () => {
    const seen: { plan: ColumnPlan | null } = { plan: null };
    const root = createStandInRoot();
    root.render(createElement(PlanProbe, { seen }));
    expect(seen.plan?.sidebar).toBe("docked");
    expect(seen.plan?.sidebarWidth).toBe(288);
    const widthWithRail = seen.plan?.columns.reduce((sum, column) => sum + column.width, 0) ?? 0;

    act(() => railStore.setHidden(true));
    expect(seen.plan?.sidebar).toBe("tucked");
    expect(seen.plan?.columns.reduce((sum, column) => sum + column.width, 0)).toBeGreaterThan(widthWithRail);

    act(() => railStore.setHidden(false));
    expect(seen.plan?.sidebar).toBe("docked");

    act(() => railStore.dragWidth(minDockedSidebarWidth));
    expect(seen.plan?.sidebarWidth).toBe(minDockedSidebarWidth);
    act(() => railStore.dragWidth(400));
    expect(seen.plan?.sidebarWidth).toBe(400);
    root.unmount();
  });
});
