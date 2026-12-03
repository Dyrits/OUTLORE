import type { MissionId, ThreadId } from "@outlore/contracts";
import { useMemo, useRef } from "react";
import type { DraggedConversation } from "../ui/conversationDragTypes";
import type { DropEdge } from "./arrangement";

/** What the controls of a pane ask of the quest's panes. */
export type PaneActions = {
  readonly close: (paneId: string) => void;
  /** Puts a conversation dragged from a list on an edge of a pane: moves its pane, or opens it there. */
  readonly dropConversation: (conversation: DraggedConversation, targetPaneId: string, edge: DropEdge) => void;
  readonly expand: (paneId: string) => void;
  readonly focus: (paneId: string) => void;
  readonly fold: (paneId: string) => void;
  /** Moves a dragged pane to an edge of another. */
  readonly move: (draggedPaneId: string, targetPaneId: string, edge: DropEdge) => void;
  /** Moves a pane toward one side from its menu, past or onto the pane there. */
  readonly moveToward: (paneId: string, edge: DropEdge) => void;
  /** Opens a quest from the channel pane: the open one's pane comes back, any other quest takes the window. */
  readonly openChannelQuest: (missionId: MissionId) => void;
  /** Opens an errand from the channel pane's History tab, whichever quest holds it. */
  readonly openChannelThread: (missionId: MissionId, threadId: ThreadId) => void;
  /** Opens a pane's list tab: the channel's Quests, or a quest's Errands. */
  readonly openList: (paneId: string) => void;
  /** Opens a thread of the quest from a pane, beside it. */
  readonly openThread: (sourcePaneId: string, threadId: ThreadId) => void;
  readonly reopenClosed: () => void;
  /** Splits a pane from its menu: the new half starts a new errand or shows one the owner picks. */
  readonly split: (paneId: string, edge: Extract<DropEdge, "right" | "bottom">) => void;
  readonly startErrand: (sourcePaneId: string) => void;
  readonly togglePin: () => void;
};

/** One set of actions for good, acting through whatever the latest render passed, so memoized panes keep still. */
export function useStableActions(actions: PaneActions): PaneActions {
  const latest = useRef(actions);
  latest.current = actions;
  return useMemo<PaneActions>(
    () => ({
      close: (paneId) => latest.current.close(paneId),
      dropConversation: (conversation, targetPaneId, edge) =>
        latest.current.dropConversation(conversation, targetPaneId, edge),
      expand: (paneId) => latest.current.expand(paneId),
      focus: (paneId) => latest.current.focus(paneId),
      fold: (paneId) => latest.current.fold(paneId),
      move: (draggedPaneId, targetPaneId, edge) => latest.current.move(draggedPaneId, targetPaneId, edge),
      moveToward: (paneId, edge) => latest.current.moveToward(paneId, edge),
      openChannelQuest: (missionId) => latest.current.openChannelQuest(missionId),
      openChannelThread: (missionId, threadId) => latest.current.openChannelThread(missionId, threadId),
      openList: (paneId) => latest.current.openList(paneId),
      openThread: (sourcePaneId, threadId) => latest.current.openThread(sourcePaneId, threadId),
      reopenClosed: () => latest.current.reopenClosed(),
      split: (paneId, edge) => latest.current.split(paneId, edge),
      startErrand: (sourcePaneId) => latest.current.startErrand(sourcePaneId),
      togglePin: () => latest.current.togglePin(),
    }),
    [],
  );
}
