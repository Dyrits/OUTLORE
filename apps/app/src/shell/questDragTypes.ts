import type { ReactNode } from "react";

// Dragging a quest onto an outpost or the Borderlands. Only the web build (the desktop window and the phone's browser) can
// drag; other builds draw the children as they are.

/** What a dragged quest carries: its mission id, under this type. */
export const questDragType = "application/x-outlore-quest";

/** A quest row that can be picked up. */
export interface DragSourceProps {
  readonly children: ReactNode;
  /** The quest's mission id. */
  readonly missionId: string;
}

/** What a dragged outpost carries: its workspace id, under this type. */
export const outpostDragType = "application/x-outlore-outpost";

/** An outpost's heading, which can be picked up to put the outpost in another place of the list. */
export interface OutpostDragSourceProps {
  readonly children: ReactNode;
  /** The outpost's workspace id. */
  readonly outpostId: string;
}

/** A place a quest can be dropped on, and where a dragged outpost can be put. */
export interface DropTargetProps {
  readonly children: ReactNode;
  /**
   * Hears the workspace id of the outpost dropped here, when the place is an outpost, and whether it was dropped on the
   * place's upper or lower half: the dragged outpost goes before or after this one.
   */
  readonly onDropOutpost?: (outpostId: string, side: "before" | "after") => void;
  /** Hears the mission id of the quest dropped here. */
  readonly onDropQuest: (missionId: string) => void;
}

/** Whether a drag in progress carries a quest, read from the types its data transfer lists. */
export const dragCarriesQuest = (types: ReadonlyArray<string>): boolean => types.includes(questDragType);

/** Whether a drag in progress carries an outpost, read from the types its data transfer lists. */
export const dragCarriesOutpost = (types: ReadonlyArray<string>): boolean => types.includes(outpostDragType);
