import type { Request, WorkspaceId } from "@outlore/contracts";

/** The request that pins an Outpost to the Pinned section, or unpins it. */
export const pinOutpostRequestOf = (
  outpostId: WorkspaceId,
  isPinned: boolean,
): Extract<Request, { _tag: "PinOutpost" }> => ({ _tag: "PinOutpost", isPinned, outpostId });

/** The accessible label of an Outpost's pin button: the action it offers and the Outpost it acts on. */
export const outpostPinLabelOf = (name: string, isPinned: boolean): string =>
  isPinned ? `Unpin ${name}` : `Pin ${name}`;
