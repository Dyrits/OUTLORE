import { canOpenBesideOf, type PaneTreeHandle, paneIdsOf } from "./arrangement";
import { closedPanes } from "./arrangement/closedPanes";
import { channelId, starterId } from "./arrangement/paneIds";
import { replacedNoticeOf } from "./paneHostRules";
import { type PaneRequest, sourcePaneOf } from "./paneRequests";

/** Whether closing a pane is worth remembering: the channel and the starter are always a press away. */
export const isRememberedPane = (paneId: string): boolean => paneId !== channelId && paneId !== starterId;

/** How panes come onto the screen: opened from a source, brought back, or asked for by the window. */
export function usePaneOpening({
  notify,
  scope,
  titleOf,
  topThreadId,
  tree,
}: {
  notify: (text: string) => void;
  /** Names the host and quest whose closed panes are remembered, or null while no quest is loaded. */
  scope: string | null;
  titleOf: (paneId: string) => string;
  topThreadId: string | null;
  tree: PaneTreeHandle;
}) {
  const paneIds = tree.arrangement === null ? [] : paneIdsOf(tree.arrangement);
  const focused = tree.recency.findLast((paneId) => paneIds.includes(paneId)) ?? null;
  const sourceOf = (isSplit: boolean) =>
    sourcePaneOf({ focused, isSplit, paneIds, questPaneId: topThreadId ?? channelId });

  const openFrom = (sourcePaneId: string, paneId: string) => {
    const result = tree.open(sourcePaneId, paneId);
    const replaced = result.replacedPaneId;
    if (replaced !== null && scope !== null && isRememberedPane(replaced)) closedPanes.push(scope, replaced);
    const notice = replacedNoticeOf(result, paneId, titleOf);
    if (notice !== null) notify(notice);
  };

  const showPane = (paneId: string) => {
    if (paneIds.includes(paneId)) {
      tree.focus(paneId);
      return;
    }
    // The channel stands left of the quest's panes when a column is free for it.
    if (paneId === channelId && canOpenBesideOf(tree.arrangement, paneId)) {
      tree.openBeside(paneId);
      return;
    }
    openFrom(sourceOf(true), paneId);
  };

  const perform = (request: PaneRequest) => {
    if (request.kind === "quest") {
      if (topThreadId !== null) showPane(topThreadId);
      return;
    }
    const { isSplit, replacedPaneId, sourcePaneId, threadId } = request;
    if (replacedPaneId !== null && paneIds.includes(replacedPaneId)) {
      tree.replace(replacedPaneId, threadId);
      return;
    }
    if (paneIds.includes(threadId)) {
      tree.focus(threadId);
      return;
    }
    openFrom(sourcePaneId !== null && paneIds.includes(sourcePaneId) ? sourcePaneId : sourceOf(isSplit), threadId);
  };

  return { focused, openFrom, paneIds, perform, showPane, sourceOf };
}
