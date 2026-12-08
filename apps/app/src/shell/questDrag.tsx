import type { DragSourceProps, DropTargetProps, OutpostDragSourceProps } from "./questDragTypes";

/** Dragging needs the web build: elsewhere a quest row is drawn as it is. */
export function DragSource({ children }: DragSourceProps) {
  return <>{children}</>;
}

/** Dropping needs the web build: elsewhere the place is drawn as it is. */
export function DropTarget({ children }: DropTargetProps) {
  return <>{children}</>;
}

/** Dragging needs the web build: elsewhere an Outpost heading is drawn as it is. */
export function OutpostDragSource({ children }: OutpostDragSourceProps) {
  return <>{children}</>;
}
