import { useState } from "react";
import { useTheme } from "../foundation/theme";
import { conversationDragType, conversationOfPayload, dragCarriesConversation } from "../ui/conversationDragTypes";
import type { DropEdge } from "./arrangement";
import { type PaneDragHandleProps, type PaneDropZoneProps, paneDragType } from "./paneDragTypes";
import { dropEdgeOf } from "./paneHostRules";

const gripGlyph = "⋮⋮";

// The same column a React Native view is on the web, so wrapping a pane in a plain element changes no layout.
const column = {
  display: "flex",
  flex: 1,
  flexDirection: "column",
  minHeight: 0,
  minWidth: 0,
  position: "relative",
} as const;

// The half of the pane a drop on each edge would give the dragged one.
const halves = {
  bottom: { bottom: 0, left: 0, right: 0, top: "50%" },
  left: { bottom: 0, left: 0, right: "50%", top: 0 },
  right: { bottom: 0, left: "50%", right: 0, top: 0 },
  top: { bottom: "50%", left: 0, right: 0, top: 0 },
} as const satisfies Record<DropEdge, object>;

/** The grip in a pane's header that the owner drags to another pane's edge. */
export function PaneDragHandle({ label, paneId }: PaneDragHandleProps) {
  const { colors } = useTheme();
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a drag has no semantic element; the pane menu moves the pane for the keyboard.
    <span
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(paneDragType, paneId);
        event.dataTransfer.effectAllowed = "move";
      }}
      style={{
        alignSelf: "center",
        color: colors.textDim,
        cursor: "grab",
        fontSize: 13,
        padding: "0 4px",
        userSelect: "none",
      }}
      title={`Drag ${label} to another pane's edge`}
    >
      {gripGlyph}
    </span>
  );
}

const isDragOverPane = (types: ReadonlyArray<string>): boolean =>
  types.includes(paneDragType) || dragCarriesConversation(types);

const edgeAt = (event: { clientX: number; clientY: number; currentTarget: Element }): DropEdge => {
  const box = event.currentTarget.getBoundingClientRect();
  return dropEdgeOf(event.clientX - box.left, event.clientY - box.top, box);
};

/** A pane that shades the half a dragged pane or conversation would take, and hears the drop. */
export function PaneDropZone({ children, onDropConversation, onDropPane }: PaneDropZoneProps) {
  const { colors } = useTheme();
  const [edge, setEdge] = useState<DropEdge | null>(null);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a drop target has no semantic element; the pane keeps its controls.
    <div
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setEdge(null);
      }}
      onDragOverCapture={(event) => {
        if (!isDragOverPane(event.dataTransfer.types)) return;
        // Heard on the way down, so a message box inside the pane does not take the drag for its own.
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        setEdge(edgeAt(event));
      }}
      onDropCapture={(event) => {
        const dragged = event.dataTransfer.getData(paneDragType);
        const conversation = conversationOfPayload(event.dataTransfer.getData(conversationDragType));
        setEdge(null);
        if (dragged === "" && conversation === null) return;
        event.preventDefault();
        event.stopPropagation();
        if (conversation === null) onDropPane(dragged, edgeAt(event));
        else onDropConversation(conversation, edgeAt(event));
      }}
      style={column}
    >
      {children}
      {edge === null ? null : (
        <div
          style={{
            ...halves[edge],
            backgroundColor: colors.accentSoft,
            border: `2px solid ${colors.accent}`,
            opacity: 0.6,
            pointerEvents: "none",
            position: "absolute",
            zIndex: 6,
          }}
        />
      )}
    </div>
  );
}
