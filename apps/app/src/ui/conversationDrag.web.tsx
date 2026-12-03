import { type ConversationDragSourceProps, conversationDragType, conversationPayloadOf } from "./conversationDragTypes";

// The same column a React Native view is on the web, so wrapping a row in a plain element changes no layout.
const column = { alignItems: "stretch", display: "flex", flexDirection: "column", minWidth: 0 } as const;

/** A row of a list that the owner drags to a pane's edge, to open or move that conversation there. */
export function ConversationDragSource({ children, missionId, threadId }: ConversationDragSourceProps) {
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a drag has no semantic element; pressing the row and the pane menu stay for the keyboard.
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(conversationDragType, conversationPayloadOf({ missionId, threadId }));
        event.dataTransfer.effectAllowed = "move";
      }}
      style={column}
    >
      {children}
    </div>
  );
}
