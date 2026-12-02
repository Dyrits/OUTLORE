import type { ConversationDragSourceProps } from "./conversationDragTypes";

/** The row as it is, where conversations cannot be dragged. */
export function ConversationDragSource({ children }: ConversationDragSourceProps) {
  return children;
}
