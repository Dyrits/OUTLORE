import { type MissionId, type MissionSummary, ThreadId } from "@outlore/contracts";
import { messageOf, type ServiceClient } from "../foundation/client";
import { pinActionOf } from "../quests/pinAction";
import { canDropOnEdgeOf, type PaneTreeHandle } from "./arrangement";
import { closedPanes } from "./arrangement/closedPanes";
import { type PaneActions, useStableActions } from "./paneActions";
import { droppedConversationOf } from "./paneHostRules";
import { channelId, starterId } from "./paneIds";
import { isDroppablePaneOf, paneMoveTargetOf } from "./paneMoves";
import type { PaneRequest } from "./paneRequests";
import { isRememberedPane, type usePaneOpening } from "./usePaneOpening";

const noRoomNotice = "No room to put the pane there: at most 4 columns and 2 rows";

/** What the owner does to the panes from their headers, menus, notches and drags. */
export function usePaneCommands({
  allowedPaneIds,
  ask,
  client,
  mission,
  missionId,
  notify,
  onOpenErrand,
  onOpenMission,
  onSelectThread,
  opening,
  openList,
  openThread,
  scope,
  topThreadId,
  tree,
}: {
  allowedPaneIds: ReadonlyArray<string> | null;
  ask: (request: PaneRequest) => void;
  client: ServiceClient;
  mission: MissionSummary | null;
  missionId: MissionId | null;
  notify: (text: string) => void;
  onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  onOpenMission: (missionId: MissionId) => void;
  onSelectThread: (threadId: ThreadId | null) => void;
  opening: ReturnType<typeof usePaneOpening>;
  /** Marks a pane's list tab as asked for. */
  openList: (paneId: string) => void;
  openThread: ThreadId | null;
  scope: string | null;
  topThreadId: string | null;
  tree: PaneTreeHandle;
}) {
  const { openFrom, paneIds, showPane, sourceOf } = opening;
  const isReopenable = (paneId: string) => !paneIds.includes(paneId) && (allowedPaneIds?.includes(paneId) ?? false);

  const close = (paneId: string) => {
    const isOnlyPane = paneIds.length === 1;
    if (isOnlyPane && paneId === channelId) return;
    // The channel takes the place of a quest's last pane, so the window is never left with nothing on it.
    if (isOnlyPane) tree.open(paneId, channelId);
    tree.close(paneId);
    if (scope !== null && isRememberedPane(paneId)) closedPanes.push(scope, paneId);
    if (paneId !== openThread) return;
    // The window stops naming a closed thread, so coming back to the quest does not open it again.
    const next = tree.recency.findLast(
      (candidate) =>
        candidate !== paneId && candidate !== topThreadId && isRememberedPane(candidate) && paneIds.includes(candidate),
    );
    onSelectThread(next === undefined ? null : ThreadId.make(next));
  };

  const togglePin = () => {
    const action = mission === null ? null : pinActionOf(mission);
    if (action !== null) client.request(action.request).catch((reason) => notify(messageOf(reason)));
  };

  const openFromPane = (sourcePaneId: string, threadId: ThreadId) => {
    const replacedPaneId = sourcePaneId === starterId ? starterId : null;
    ask({ isSplit: false, kind: "thread", replacedPaneId, sourcePaneId, threadId });
    onSelectThread(threadId);
  };

  const actions: PaneActions = useStableActions({
    close,
    dropConversation: (conversation, targetPaneId, edge) => {
      const drop = droppedConversationOf({
        arrangement: tree.arrangement,
        conversation,
        edge,
        openMissionId: missionId,
        targetPaneId,
      });
      if (drop === "place") tree.dropOnEdge(conversation.threadId, targetPaneId, edge);
      else if (drop === "open-beside") openFrom(targetPaneId, conversation.threadId);
      else if (drop === "no-room") notify(noRoomNotice);
      else if (drop === "another-quest")
        notify("That conversation belongs to another quest: open the quest to place it");
    },
    expand: tree.expand,
    focus: tree.focus,
    fold: (paneId) => {
      // The channel and the starter leave the panes when folded; a notch or a press brings them back.
      if (isRememberedPane(paneId)) tree.fold(paneId);
      else close(paneId);
    },
    move: (draggedPaneId, targetPaneId, edge) => {
      if (draggedPaneId === targetPaneId) return;
      if (!isDroppablePaneOf(draggedPaneId, paneIds, allowedPaneIds))
        notify("That pane is not one of this quest's: open its quest to place it");
      else if (canDropOnEdgeOf(tree.arrangement, draggedPaneId, targetPaneId, edge))
        tree.dropOnEdge(draggedPaneId, targetPaneId, edge);
      else notify(noRoomNotice);
    },
    moveToward: (paneId, edge) => {
      const targetPaneId = paneMoveTargetOf(tree.arrangement, tree.slots, paneId, edge);
      if (targetPaneId !== null) tree.dropOnEdge(paneId, targetPaneId, edge);
    },
    openChannelQuest: (id) => {
      if (id === missionId && topThreadId !== null) showPane(topThreadId);
      else onOpenMission(id);
    },
    openChannelThread: (id, threadId) => {
      if (id === missionId) openFromPane(channelId, threadId);
      else onOpenErrand(id, threadId);
    },
    openList: (paneId) => {
      showPane(paneId);
      openList(paneId);
    },
    openThread: openFromPane,
    reopenClosed: () => {
      const paneId = scope === null ? null : closedPanes.take(scope, isReopenable);
      if (paneId !== null) openFrom(sourceOf(true), paneId);
    },
    split: (paneId, edge) => tree.dropOnEdge(starterId, paneId, edge),
    startErrand: (sourcePaneId) => {
      if (paneIds.includes(starterId)) tree.focus(starterId);
      else openFrom(sourcePaneId, starterId);
    },
    togglePin,
  });

  return { actions, hasClosedPanes: scope !== null && closedPanes.has(scope, isReopenable) };
}
