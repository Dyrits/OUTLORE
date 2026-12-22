import type { MissionState, ThreadId, ThreadState } from "@outlore/contracts";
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

/**
 * Whether the channel's head draws its quest button. While the channel is the last column shown and the quest column is
 * away, the Quests notch on its right edge carries the same mark and leads back, so the head draws no second one.
 */
export function isQuestButtonShownOf(shown: ReadonlyArray<ColumnKind>): boolean {
  return shown.includes("quest") || shown.at(-1) !== "channel";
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
 * open quest's thread in the quest column, and the open errand in the errand panel. A column on its list holds none,
 * and the channel's conversation marks itself (chroniclerChat.tsx), since its pane knows which tab is up.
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
