import { useLayoutEffect, useMemo, useRef } from "react";
import { useWindowDimensions } from "react-native";
import { useIslandFrame } from "../../foundation/islands";
import { useSidebarPreference } from "../../foundation/sidebarPreference";
import { useRailState } from "../railStore";
import { mountedColumnsOf } from "./columnHostRules";
import { type ColumnKind, type ColumnPlan, columnPlanOf } from "./columnPlan";
import type { ColumnShares } from "./columnShares";
import type { ColumnState } from "./columnState";
import { sidebarInputOf } from "./sidebarStance";

/**
 * The plan of the columns for this window (realm-workspaces, tasks 06 and 08, review fix B), and the columns that
 * mount. The docked rail's hidden state and width come from the rail's store, which the window's frame writes, so
 * hiding the rail, showing it or dragging its edge plans the columns again. A column that was shown and is away stays
 * mounted, so it keeps its tab, scroll and draft for the way back.
 */
export function useColumnPlan(input: { readonly columns: ColumnState; readonly shares: ColumnShares }): {
  readonly mounted: ReadonlyArray<ColumnKind>;
  readonly plan: ColumnPlan;
} {
  const { columns, shares } = input;
  const islands = useIslandFrame();
  const { width: windowWidth } = useWindowDimensions();
  const { isPinned, mode } = useSidebarPreference();
  const rail = useRailState();
  const plan = useMemo(
    () =>
      columnPlanOf({
        expanded: columns.expanded,
        foldedColumns: columns.foldedColumns,
        isErrandPanelOpen: columns.isErrandPanelOpen,
        islandGap: islands?.gap ?? 0,
        isQuestPanelShown: columns.isQuestPanelShown,
        ...sidebarInputOf({ isPinned, mode, rail, windowWidth }),
        lastPanel: columns.lastPanel,
        weights: shares,
        windowWidth,
      }),
    [columns, islands, isPinned, mode, rail, shares, windowWidth],
  );
  const shownBefore = useRef<Set<ColumnKind>>(new Set());
  useLayoutEffect(() => {
    for (const column of plan.columns) shownBefore.current.add(column.kind);
  }, [plan.columns]);
  return { mounted: mountedColumnsOf(columns, plan, shownBefore.current), plan };
}
