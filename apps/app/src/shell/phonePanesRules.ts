import type { ThreadSummary } from "@outlore/contracts";
import { type ArrangedPanes, leafOf, paneIdsOf, replacePane, type SavedArrangement } from "./arrangement";
import { channelId } from "./paneIds";

// The phone's single-pane flow (realm-workspaces): one pane shows at a time, so a quest's saved Arrangement opens as
// the pane it was left on, and a tree with several panes opens as a sheet that lists them.

// The desktop's channel pane is a place of its own on the phone, so it never counts among a quest's panes.
const questPanesOf = (saved: SavedArrangement): ReadonlyArray<string> =>
  paneIdsOf(saved.arrangement).filter((paneId) => paneId !== channelId);

/** What a quest's saved Arrangement asks of the phone when the quest opens. */
export type PhonePaneMemory =
  | { kind: "none" }
  | { kind: "restore"; paneId: string }
  | { kind: "sheet"; panes: ReadonlyArray<string> };

/**
 * Says what the quest's saved Arrangement opens on the phone: nothing while none is saved or the quest's own pane is
 * saved, the one pane the owner left, or a sheet listing a tree's panes in left-to-right, top-to-bottom order.
 */
export const paneMemoryOf = (saved: SavedArrangement | null, rootPaneId: string): PhonePaneMemory => {
  if (saved === null) return { kind: "none" };
  const panes = questPanesOf(saved);
  const solePane = panes[0] ?? null;
  if (panes.length === 1 && solePane !== null)
    return solePane === rootPaneId ? { kind: "none" } : { kind: "restore", paneId: solePane };
  return { kind: "sheet", panes };
};

/** The record after the owner chooses a pane in the sheet: the tree and folds stay, and the chosen pane becomes the most recently used, which the oldest-first recency list ends with. */
export const chosenPaneSavedOf = (saved: SavedArrangement, paneId: string): ArrangedPanes => ({
  arrangement: saved.arrangement,
  folded: saved.folded,
  recency: [...saved.recency.filter((candidate) => candidate !== paneId), paneId],
});

// The desktop's channel stands beside the quest's one pane, so only that pane changes and the split stays as saved.
const swappedPaneSavedOf = (saved: SavedArrangement, replacedId: string, paneId: string): ArrangedPanes => {
  const isOtherPane = (candidate: string) => candidate !== replacedId && candidate !== paneId;
  return {
    arrangement: replacePane(saved.arrangement, replacedId, paneId),
    folded: saved.folded.filter(isOtherPane),
    recency: [...saved.recency.filter(isOtherPane), paneId],
  };
};

/** The record the phone keeps for the pane it shows, or null when a saved split of the quest's panes must not be collapsed. */
export const shownPaneSavedOf = (saved: SavedArrangement | null, paneId: string): ArrangedPanes | null => {
  const single: ArrangedPanes = { arrangement: leafOf(paneId), folded: [], recency: [paneId] };
  if (saved === null) return single;
  const questPanes = questPanesOf(saved);
  if (questPanes.length > 1) return null;
  const solePane = questPanes[0] ?? null;
  if (solePane === null || paneIdsOf(saved.arrangement).length === 1) return single;
  // The pane already beside the channel keeps its place and its fold.
  if (solePane === paneId) return chosenPaneSavedOf(saved, paneId);
  return swappedPaneSavedOf(saved, solePane, paneId);
};

/** One row of the sheet listing a quest's panes: the pane it opens, its name, its note, and its state. */
export type PhonePaneRow = {
  readonly isQuest: boolean;
  readonly key: string;
  readonly note: string;
  readonly paneId: string;
  readonly state: ThreadSummary["shownState"] | null;
  readonly title: string;
};

/** Names the sheet's rows: the quest's pane for the quest, the others for the errands they show, in tree order. */
export const paneRowsOf = (
  panes: ReadonlyArray<string>,
  threads: ReadonlyArray<ThreadSummary>,
  rootPaneId: string,
  questTitle: string,
): ReadonlyArray<PhonePaneRow> =>
  panes.flatMap((paneId): ReadonlyArray<PhonePaneRow> => {
    if (paneId === rootPaneId)
      return [{ isQuest: true, key: paneId, note: "Quest", paneId, state: null, title: questTitle }];
    const threadRow = threads.find((candidate) => candidate.id === paneId);
    if (threadRow === undefined) return [];
    return [
      {
        isQuest: false,
        key: paneId,
        note: "Errand",
        paneId,
        state: threadRow.shownState,
        title: threadRow.title,
      },
    ];
  });
