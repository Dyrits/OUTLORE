// The column plan of the wide window: which columns show, how wide each is, and whether the sidebar is docked. It is the one
// place that holds the width table of the specification (CHG-0954, revised for folding in CHG-0955). Nothing draws it yet.

import { type ColumnShares, sharesOf, shownWeightsOf } from "./columnShares";

/** The columns of the wide window, from the left: the channel, the quest panel, and the errand panel. */
export type ColumnKind = "channel" | "quest" | "errand";

/** The two panels the owner can bring back last; below 1170 px the one not brought back last gives way. */
export type PanelKind = "quest" | "errand";

/** The columns the owner can fold. The errand column is not one: folding it closes it (task 60). */
export type FoldableColumn = "channel" | "quest";

/** Windows narrower than this get the narrow view, which the plan does not answer for. */
export const narrowBelow = 820;
/** From this width three columns fit beside each other. */
export const tripleFrom = 1170;
/** From this width the sidebar can be docked beside the columns. */
export const dockFrom = 1400;
/** The least width of a column, in points. */
export const minColumnWidth = 380;
/** The least width of a docked sidebar, in points. */
export const minDockedSidebarWidth = 240;
/** The least gap between columns when the owner chose one, in points. */
export const minGap = 4;

/** Three columns and a docked sidebar have five gaps between them and at the edges. */
const dockedGapCount = 5;

/** What the window and the owner's choices say about the columns. */
export type ColumnPlanInput = {
  readonly expanded: ColumnKind | null;
  readonly foldedColumns: ReadonlyArray<FoldableColumn>;
  readonly isErrandPanelOpen: boolean;
  readonly isQuestPanelShown: boolean;
  /** False when the owner hid the sidebar or chose the overlay. */
  readonly isSidebarShownDocked: boolean;
  /** The chosen gap between Islands; 0 in the Flat layout. */
  readonly islandGap: number;
  readonly lastPanel: PanelKind;
  /** The owner's chosen sidebar width, in points. */
  readonly sidebarWidth: number;
  /** The widths the owner dragged the columns to, per kind (task 08); a column with none takes the mean of the stored ones. */
  readonly weights?: ColumnShares | undefined;
  readonly windowWidth: number;
};

/** A column that shows, with its width in points. */
export type PlannedColumn = { readonly kind: ColumnKind; readonly width: number };

/** Where everything goes at one window width: the sidebar, the columns shown, and the columns that are on but away. */
export type ColumnPlan = {
  /** The columns that are on but not shown: folded, given way, or hidden by an expanded one. */
  readonly away: ReadonlyArray<ColumnKind>;
  /** The columns that show, from the left. */
  readonly columns: ReadonlyArray<PlannedColumn>;
  readonly gap: number;
  readonly sidebar: "docked" | "tucked";
  /** The docked sidebar's width; 0 when tucked. */
  readonly sidebarWidth: number;
};

/** The columns that are on, from the left: the channel, then the quest panel when shown, then the errand panel when open with it. */
export function presentColumnsOf(
  panels: Pick<ColumnPlanInput, "isErrandPanelOpen" | "isQuestPanelShown">,
): ReadonlyArray<ColumnKind> {
  if (!panels.isQuestPanelShown) return ["channel"];
  return panels.isErrandPanelOpen ? ["channel", "quest", "errand"] : ["channel", "quest"];
}

/** The columns on and not folded. When every column on is folded, the last one on comes back, so one always shows. */
const unfoldedOf = (input: ColumnPlanInput, present: ReadonlyArray<ColumnKind>): ReadonlyArray<ColumnKind> => {
  const unfolded = present.filter((kind) => !input.foldedColumns.some((folded) => folded === kind));
  return unfolded.length > 0 ? unfolded : present.slice(-1);
};

/** How many columns fit: three from 1170 px, two below. It does not depend on how many columns show. */
const slotsOf = (windowWidth: number): number => (windowWidth >= tripleFrom ? 3 : 2);

/**
 * The columns that show. An expanded column that is on is the only one. Otherwise, when there is no room for every
 * unfolded column, the quest or errand column not brought back last gives way; the channel never does.
 */
const shownOf = (
  input: ColumnPlanInput,
  present: ReadonlyArray<ColumnKind>,
  slots: number,
): ReadonlyArray<ColumnKind> => {
  const { expanded } = input;
  if (expanded !== null && present.includes(expanded)) return [expanded];
  const unfolded = unfoldedOf(input, present);
  if (unfolded.length <= slots) return unfolded;
  const givesWay: PanelKind = input.lastPanel === "quest" ? "errand" : "quest";
  return unfolded.filter((kind) => kind !== givesWay);
};

/** The docked sidebar's width: the owner's, capped so that the slots keep their 380 px, and never under 240 px. */
const dockedWidthOf = (input: ColumnPlanInput, slots: number): number => {
  const gapsAllowance = input.islandGap === 0 ? 0 : dockedGapCount * minGap;
  const room = input.windowWidth - slots * minColumnWidth - gapsAllowance;
  return Math.max(minDockedSidebarWidth, Math.min(input.sidebarWidth, room));
};

/** The gap the owner chose, capped by what the slots leave, and never under 4 px. The gap yields before a column does. */
const gapOf = (input: ColumnPlanInput, dockedWidth: number, slots: number, isDocked: boolean): number => {
  if (input.islandGap === 0) return 0;
  const room = input.windowWidth - dockedWidth - slots * minColumnWidth;
  const fitting = Math.floor(room / (slots + 1 + (isDocked ? 1 : 0)));
  return Math.max(minGap, Math.min(input.islandGap, fitting));
};

/**
 * The shown columns share the room by the weights the owner dragged them to (task 08), floored; the last one takes
 * what rounding left. A column with no stored width takes the mean of the stored ones, and none goes under the least.
 */
const widthsOf = (
  shown: ReadonlyArray<ColumnKind>,
  room: number,
  weights: ColumnShares,
): ReadonlyArray<PlannedColumn> => {
  const widths = sharesOf(room, shownWeightsOf(weights, shown), minColumnWidth).map((share) => Math.floor(share));
  return shown.map((kind, index) => ({
    kind,
    width:
      index === shown.length - 1 ? room - widths.slice(0, -1).reduce((sum, width) => sum + width, 0) : widths[index],
  }));
};

/**
 * The plan for one window: the sidebar docked from 1400 px when the owner shows it, the columns that show with their
 * widths, the gap between them, and the columns that are on but away. The caller does not ask below 820 px.
 */
export function columnPlanOf(input: ColumnPlanInput): ColumnPlan {
  const present = presentColumnsOf(input);
  const slots = slotsOf(input.windowWidth);
  const shown = shownOf(input, present, slots);
  const isDocked = input.windowWidth >= dockFrom && input.isSidebarShownDocked;
  const sidebarWidth = isDocked ? dockedWidthOf(input, slots) : 0;
  const gap = gapOf(input, sidebarWidth, slots, isDocked);
  // The gaps: one before each shown column and one after the last, and one more when the sidebar is docked.
  const gapCount = shown.length + 1 + (isDocked ? 1 : 0);
  return {
    away: present.filter((kind) => !shown.includes(kind)),
    columns: widthsOf(shown, input.windowWidth - sidebarWidth - gap * gapCount, input.weights ?? {}),
    gap,
    sidebar: isDocked ? "docked" : "tucked",
    sidebarWidth,
  };
}

/** The sidebar answer the wide shell follows while the columns show: where it stands, its width, and the frame's gap. */
export type ShellSidebar = {
  readonly gap: number;
  /** Whether the sidebar stands docked beside the columns; below 1400 px, or hidden or floating, it never does. */
  readonly isDocked: boolean;
  /** The docked sidebar's width as the plan returns it; 0 when it is not docked. */
  readonly sidebarWidth: number;
};

/**
 * The plan's sidebar answer for the wide shell (task 07): below 1400 px the sidebar is tucked whatever the rail was,
 * and from 1400 px a docked one takes the plan's width while the frame takes the plan's gap. The columns' own state
 * changes neither: the answer depends on the window, the chosen rail width and gap alone, so both panels are asked
 * about as if they were on.
 */
export function shellSidebarOf(input: {
  readonly isSidebarShownDocked: boolean;
  readonly islandGap: number;
  readonly railWidth: number;
  readonly windowWidth: number;
}): ShellSidebar {
  const plan = columnPlanOf({
    expanded: null,
    foldedColumns: [],
    isErrandPanelOpen: true,
    islandGap: input.islandGap,
    isQuestPanelShown: true,
    isSidebarShownDocked: input.isSidebarShownDocked,
    lastPanel: "quest",
    sidebarWidth: input.railWidth,
    windowWidth: input.windowWidth,
  });
  return { gap: plan.gap, isDocked: plan.sidebar === "docked", sidebarWidth: plan.sidebarWidth };
}
