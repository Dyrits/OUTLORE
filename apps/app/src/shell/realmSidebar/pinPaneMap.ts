import type { MissionState, ThreadState, ThreadSummary } from "@outlore/contracts";
import {
  type LayoutBounds,
  layoutOf,
  type PaneSlot,
  paneIdsOf,
  pruneArrangement,
  type SavedArrangement,
} from "../arrangement";
import { childStatusOf } from "../arrangement/childNotches";
import { channelId } from "../arrangement/paneIds";

/**
 * The small map of a Pin: a rectangle for each of the quest's saved panes in the shape the owner left, or null for a
 * plain row, where the device has no Arrangement or it holds a single pane.
 */
export const pinPaneMapOf = (saved: SavedArrangement | null, size: LayoutBounds): ReadonlyArray<PaneSlot> | null => {
  if (saved === null) return null;
  const paneIds = paneIdsOf(saved.arrangement).filter((paneId) => paneId !== channelId);
  if (paneIds.length < 2) return null;
  const tree = pruneArrangement(saved.arrangement, paneIds);
  // A minimum of one pixel keeps every pane on the map, however small.
  return tree === null ? null : layoutOf(tree, saved.recency, size, 1).slots;
};

/**
 * The most urgent state among a Pin's panes: the quest's pane by its own thread, an errand's with what hangs beneath
 * it. While the threads are unread it is the quest's own rolled-up state.
 */
export const worstPaneStateOf = (
  paneIds: ReadonlyArray<string>,
  threads: ReadonlyArray<Pick<ThreadSummary, "id" | "shownState" | "state">> | null,
  topThreadId: string,
  questState: MissionState,
): MissionState | ThreadState => {
  const states = (threads ?? [])
    .filter((thread) => paneIds.includes(thread.id))
    .map((thread) => ({ state: thread.id === topThreadId ? thread.state : thread.shownState }));
  // Only finished work has no urgency, so panes with none of it are all done.
  return childStatusOf(states) ?? states[0]?.state ?? questState;
};
