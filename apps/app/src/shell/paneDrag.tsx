import type { PaneDragHandleProps, PaneDropZoneProps } from "./paneDragTypes";

/** No handle where panes cannot be dragged. */
export function PaneDragHandle(_: PaneDragHandleProps) {
  return null;
}

/** The pane as it is, where panes cannot be dragged. */
export function PaneDropZone({ children }: PaneDropZoneProps) {
  return children;
}
