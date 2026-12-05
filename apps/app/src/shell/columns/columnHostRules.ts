import type { ThreadId } from "@outlore/contracts";
import type { SidebarMode } from "../../foundation/sidebarPreferenceRules";
import { type ColumnKind, type ColumnPlan, presentColumnsOf } from "./columnPlan";
import { type ColumnState, revealedColumn } from "./columnState";

// What the column host decides with (realm-workspaces, task 06): which columns mount, which conversations are shown,
// and what the window's openings do to the state. The rules are pure; the host only draws them.

/** What the window opened since the columns last looked. */
export type OpeningChange = {
  readonly isErrandOpened: boolean;
  readonly isQuestOpened: boolean;
};

/** Which opening the window's changing count and errand name: an errand, a quest, or nothing new. */
export function openingChangeOf(
  previous: { readonly openCount: number; readonly openThread: ThreadId | null },
  current: { readonly openCount: number; readonly openThread: ThreadId | null },
): OpeningChange {
  return {
    isErrandOpened: current.openThread !== null && current.openThread !== previous.openThread,
    isQuestOpened: current.openCount > previous.openCount,
  };
}

/** The state after the window opened something: an errand brings its panel, a quest its own back unfolded. */
export function revealedColumnsOf(state: ColumnState, change: OpeningChange): ColumnState {
  if (change.isErrandOpened) return revealedColumn(state, "errand");
  if (change.isQuestOpened) return revealedColumn(state, "quest");
  return state;
}

/** Whether the sidebar stands in the frame now, taking room beside the columns: a pinned one does too. */
export function isSidebarInFrameOf(input: {
  readonly isPinned: boolean;
  readonly isRailHidden: boolean;
  readonly mode: SidebarMode;
}): boolean {
  return input.mode === "docked" ? !input.isRailHidden : input.isPinned;
}

/** Which columns mount: the ones on, except one the window has never shown, which waits until it has room for it. */
export function mountedColumnsOf(
  state: ColumnState,
  plan: ColumnPlan,
  shownBefore: ReadonlySet<ColumnKind>,
): ReadonlyArray<ColumnKind> {
  const shown = new Set(plan.columns.map((column) => column.kind));
  return presentColumnsOf(state).filter((kind) => shown.has(kind) || shownBefore.has(kind));
}

/**
 * The conversations the shown columns hold, which are then read (CHG-0569) and marked as open beside each other: the
 * open quest's thread in the quest column, and the open errand in the errand panel. A column on its list holds none.
 */
export function shownThreadIdsOf(
  shown: ReadonlyArray<ColumnKind>,
  open: { readonly errandThreadId: ThreadId | null; readonly questThreadId: ThreadId | null },
): ReadonlyArray<ThreadId> {
  const ids: ThreadId[] = [];
  if (shown.includes("quest") && open.questThreadId !== null) ids.push(open.questThreadId);
  if (shown.includes("errand") && open.errandThreadId !== null) ids.push(open.errandThreadId);
  return ids;
}
