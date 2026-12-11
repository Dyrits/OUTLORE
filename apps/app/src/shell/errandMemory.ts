import { type MissionId, ThreadId } from "@outlore/contracts";
import type { OutpostView } from "./outpostViews";

// Which errand each quest of a place was left on (realm-workspaces, tasks 07 and 10). The wide window's columns and the
// phone's single pane both follow these rules: a quest reopens on the errand its owner left open in it, and going back
// to the quest itself forgets it.

/** Each quest's open errand once this quest has `errandId` open, or, with null, once its owner went back to it. */
export function errandsKeptOf(
  errandByQuest: OutpostView["errandByQuest"],
  questId: string,
  errandId: string | null,
): OutpostView["errandByQuest"] {
  if (errandId !== null) return { ...errandByQuest, [questId]: errandId };
  return Object.fromEntries(Object.entries(errandByQuest).filter(([key]) => key !== questId));
}

/**
 * The errand a quest opens on: the one its owner left open on this device, dropped when it is no longer one of the
 * quest's threads or was archived, so a vanished or put-away errand leaves the quest itself to show.
 */
export function restoredErrandOf(
  view: OutpostView,
  questId: MissionId,
  threads: ReadonlyArray<{ readonly id: string; readonly isArchived?: boolean | undefined }>,
): ThreadId | null {
  const errand = view.errandByQuest[`${questId}`];
  const isListed = threads.some((thread) => thread.id === errand && thread.isArchived !== true);
  return errand !== undefined && isListed ? ThreadId.make(errand) : null;
}
