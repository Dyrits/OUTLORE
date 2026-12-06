import type { MissionState, ThreadId, ThreadState } from "@outlore/contracts";
import type { SidebarMode } from "../../foundation/sidebarPreferenceRules";
import { type RailState, railWidthIn } from "../railStore";
import { type ColumnKind, type ColumnPlan, presentColumnsOf } from "./columnPlan";
import { type ColumnState, revealedColumn } from "./columnState";

// What the column host decides with (realm-workspaces, task 06): which columns mount, which conversations are shown,
// and what the window's openings do to the state. The rules are pure; the host only draws them.

/** What the window opened since the columns last looked. */
export type OpeningChange = {
  readonly isErrandOpened: boolean;
  readonly isQuestOpened: boolean;
};

/** What the window names of its openings: the count of quests and of errands opened, and the errand open. */
export type WindowOpenings = {
  readonly errandOpenCount: number;
  readonly openCount: number;
  readonly openThread: ThreadId | null;
};

/**
 * Which opening the window's changing counts and errand name: an errand, a quest, or nothing new. An errand opened
 * again, while it is already the open one, is an opening too: it brings a closed errand panel back.
 */
export function openingChangeOf(previous: WindowOpenings, current: WindowOpenings): OpeningChange {
  return {
    isErrandOpened:
      current.openThread !== null &&
      (current.openThread !== previous.openThread || current.errandOpenCount > previous.errandOpenCount),
    isQuestOpened: current.openCount > previous.openCount,
  };
}

/** The state after the window opened something: an errand brings its panel, a quest its own back unfolded. */
export function revealedColumnsOf(state: ColumnState, change: OpeningChange): ColumnState {
  if (change.isErrandOpened) return revealedColumn(state, "errand");
  if (change.isQuestOpened) return revealedColumn(state, "quest");
  return state;
}

/**
 * Whether the sidebar stands docked beside the columns (task 07): only the docked mode does, and never while the owner
 * has it hidden; an overlay, pinned or not, floats over the columns, whatever the width.
 */
export function isSidebarDockedOf(input: {
  readonly isPinned?: boolean | undefined;
  readonly isRailHidden: boolean;
  readonly mode: SidebarMode;
}): boolean {
  return input.mode === "docked" ? !input.isRailHidden : input.isPinned === true;
}

/**
 * What the column plan and the shell's sidebar answer both read of the sidebar (review fix B): whether it stands in
 * the frame (docked and shown, or a pinned overlay) and the rail's width held within a quarter of the window.
 */
export function sidebarInputOf(input: {
  readonly isPinned?: boolean | undefined;
  readonly mode: SidebarMode;
  readonly rail: RailState;
  readonly windowWidth: number;
}): {
  readonly isSidebarShownDocked: boolean;
  readonly sidebarWidth: number;
} {
  return {
    isSidebarShownDocked: isSidebarDockedOf({
      isPinned: input.isPinned,
      isRailHidden: input.rail.isHidden,
      mode: input.mode,
    }),
    sidebarWidth: railWidthIn(input.rail, input.windowWidth),
  };
}

/**
 * Whether an errand needs the owner, the dot on the errand panel's button (task 07): any errand of the open quest
 * showing Attention or Failed, the states that wait for the owner alone.
 */
export function errandNeedsOwnerOf(
  errands: ReadonlyArray<{ readonly isArchived?: boolean | undefined; readonly state: ThreadState }>,
): boolean {
  return errands.some(
    (errand) => errand.isArchived !== true && (errand.state === "Attention" || errand.state === "Failed"),
  );
}

/** Whether the open quest itself needs the owner, which counts toward the dot on the channel's quests button (task 07). */
export function missionNeedsOwnerOf(state: MissionState): boolean {
  return state === "Attention" || state === "Failed";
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
