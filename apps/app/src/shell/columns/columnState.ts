// What each gesture does to the columns' state: fold, bring back, close, expand and toggle (task 60). The rules are the
// specification's "Folding and notches" (CHG-0955, CHG-0957); nothing applies them to a window yet.

import { type ColumnKind, type FoldableColumn, type PanelKind, presentColumnsOf } from "./columnPlan";

/** What the owner did to the columns: which panels are on, which columns are folded, which panel came back last, and which column is expanded. */
export type ColumnState = {
  /** The column that has all the room, or null. It is never saved. */
  readonly expanded: ColumnKind | null;
  /** The columns the owner folded. The errand column is never one: folding it closes it. */
  readonly foldedColumns: ReadonlyArray<FoldableColumn>;
  /** Whether the errand panel is open. It is one value for the device, whatever quest is open. */
  readonly isErrandPanelOpen: boolean;
  /** Whether the quest panel is on. While it is not, the errand panel is away with it, and comes back with it. */
  readonly isQuestPanelShown: boolean;
  /** The panel brought back last; below 1170 px the other one gives way. */
  readonly lastPanel: PanelKind;
};

/** Nothing folded or expanded, the quest panel on and the errand panel out. */
export const initialColumnState: ColumnState = {
  expanded: null,
  foldedColumns: [],
  isErrandPanelOpen: false,
  isQuestPanelShown: true,
  lastPanel: "quest",
};

/** Whether a column is folded in a state. */
const isFoldedIn = (state: ColumnState, kind: ColumnKind): boolean =>
  state.foldedColumns.some((folded) => folded === kind);

/**
 * The state at rest, which the result of every gesture below goes through: one column on always comes back unfolded, and
 * an expanded column that is not on, or is folded, is no longer expanded.
 */
export function settledColumns(state: ColumnState): ColumnState {
  const present = presentColumnsOf(state);
  // When every column on is folded, the last one on comes back, so one always shows.
  const last = present.slice(-1)[0];
  const foldedColumns = present.every((kind) => isFoldedIn(state, kind))
    ? state.foldedColumns.filter((folded) => folded !== last)
    : state.foldedColumns;
  const { expanded } = state;
  const isExpandedShown = expanded !== null && present.includes(expanded) && !isFoldedIn(state, expanded);
  return { ...state, expanded: isExpandedShown ? expanded : null, foldedColumns };
}

/**
 * The state with a column brought back unfolded and nothing expanded, as a notch, a Show button or an opening does; a
 * panel brought back is shown, the errand panel shows the quest panel with it, and a folded quest stays folded.
 */
export function revealedColumn(state: ColumnState, kind: ColumnKind): ColumnState {
  const changes = {
    channel: {},
    errand: { isErrandPanelOpen: true, isQuestPanelShown: true, lastPanel: "errand" },
    quest: { isQuestPanelShown: true, lastPanel: "quest" },
  } as const satisfies Record<ColumnKind, Partial<ColumnState>>;
  return settledColumns({
    ...state,
    ...changes[kind],
    expanded: null,
    foldedColumns: state.foldedColumns.filter((folded) => folded !== kind),
  });
}

/**
 * The state with a panel closed or hidden and nothing expanded: the quest panel leaves the folds, the errand panel stays
 * as it was so that it comes back with it, and a closed errand panel makes the quest the one brought back last.
 */
export function closedColumn(state: ColumnState, panel: PanelKind): ColumnState {
  const changes = {
    errand: { isErrandPanelOpen: false, lastPanel: "quest" },
    quest: { foldedColumns: state.foldedColumns.filter((folded) => folded !== "quest"), isQuestPanelShown: false },
  } as const satisfies Record<PanelKind, Partial<ColumnState>>;
  return settledColumns({ ...state, ...changes[panel], expanded: null });
}

/** The state with a column folded once and nothing expanded; the errand column is the last one, so folding it closes it. */
export function foldedColumn(state: ColumnState, kind: ColumnKind): ColumnState {
  if (kind === "errand") return closedColumn(state, "errand");
  const foldedColumns = isFoldedIn(state, kind) ? state.foldedColumns : [...state.foldedColumns, kind];
  return settledColumns({ ...state, expanded: null, foldedColumns });
}

/** The state with one column expanded, which for a panel also becomes the one brought back last; the folds stay as they are. */
export function expandedColumn(state: ColumnState, kind: ColumnKind): ColumnState {
  const lastPanel = kind === "channel" ? state.lastPanel : kind;
  return settledColumns({ ...state, expanded: kind, lastPanel });
}

/** The state with the expand ended, as Shrink, Escape or switching Outpost does; the folds stay as they are. */
export function unexpandedColumns(state: ColumnState): ColumnState {
  return settledColumns({ ...state, expanded: null });
}

/**
 * The state after a panel's own button is pressed, which closes the panel while its column shows and otherwise brings the
 * column back as it was left, whether it was folded, closed or had given way.
 */
export function toggledColumn(state: ColumnState, panel: PanelKind, isShown: boolean): ColumnState {
  return isShown ? closedColumn(state, panel) : revealedColumn(state, panel);
}
