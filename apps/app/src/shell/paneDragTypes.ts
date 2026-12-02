import type { ReactNode } from "react";
import type { DraggedConversation } from "../ui/conversationDragTypes";
import type { DropEdge } from "./arrangement";

// Dragging a pane, or a conversation from a list, to another pane's edge. Only the web build (the desktop window and a browser) can drag; other builds
// split from the pane menu.

/** What a dragged pane carries: its pane identifier, under this type. */
export const paneDragType = "application/x-outlore-pane";

/** The handle a pane is picked up by. */
export type PaneDragHandleProps = { readonly label: string; readonly paneId: string };

/** A pane another can be dropped on, near one of its edges. */
export type PaneDropZoneProps = {
  readonly children: ReactNode;
  /** Hears which conversation, picked up from a list, was dropped here and on which edge of this pane. */
  readonly onDropConversation: (conversation: DraggedConversation, edge: DropEdge) => void;
  /** Hears which pane was dropped here and on which edge of this one. */
  readonly onDropPane: (draggedPaneId: string, edge: DropEdge) => void;
};
