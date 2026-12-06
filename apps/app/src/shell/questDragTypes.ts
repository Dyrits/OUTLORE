import type { ReactNode } from "react";

// Dragging a quest onto an Outpost or the Borderlands, or dragging an Outpost to reorder it.
// Only the web build (the desktop window and paired browsers) drags; native draws children as they are.

/** What a dragged quest carries: its mission id, under this type. */
export const questDragType = "application/x-outlore-quest";

/** A quest row that can be picked up. */
export type DragSourceProps = {
  readonly children: ReactNode;
  /** The quest's mission id. */
  readonly missionId: string;
};

/** What a dragged Outpost carries: its workspace id, under this type. */
export const outpostDragType = "application/x-outlore-outpost";

/** An Outpost's heading, which can be picked up to put the Outpost in another place of its group. */
export type OutpostDragSourceProps = {
  readonly children: ReactNode;
  /** The Outpost's workspace id. */
  readonly outpostId: string;
};

/** A place a quest can be dropped on, and where a dragged Outpost can be put. */
export type DropTargetProps = {
  readonly children: ReactNode;
  /** Hears the mission id of the quest dropped here. */
  readonly onDropQuest: (missionId: string) => void;
  /**
   * Hears the workspace id of the Outpost dropped here, when the place is an Outpost, and whether it was dropped on
   * the upper or lower half: the dragged Outpost goes before or after this one.
   */
  readonly onDropOutpost?: ((outpostId: string, side: "before" | "after") => void) | undefined;
};

/** Whether a drag in progress carries a quest, read from the types its data transfer lists. */
export const dragCarriesQuest = (types: ReadonlyArray<string>): boolean => types.includes(questDragType);

/** Whether a drag in progress carries an Outpost, read from the types its data transfer lists. */
export const dragCarriesOutpost = (types: ReadonlyArray<string>): boolean => types.includes(outpostDragType);
