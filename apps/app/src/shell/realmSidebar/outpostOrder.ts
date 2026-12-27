import type { WorkspaceId } from "@outlore/contracts";

/** Minimal Outpost shape needed for sidebar and phone ordering. */
export type OrderableOutpost = {
  readonly id: WorkspaceId;
  readonly pinnedAt?: number | null | undefined;
};

const isPinned = (outpost: OrderableOutpost): boolean => (outpost.pinnedAt ?? null) !== null;

/**
 * Orders a Realm's Outposts: pinned first, then unpinned, keeping the host's own list order within each group
 * (a newly created Outpost sits last in the unpinned group). Used by both the wide sidebar and the phone's Outposts and Quests tabs.
 */
export const outpostOrderOf = <Item extends OrderableOutpost>(outposts: ReadonlyArray<Item>): ReadonlyArray<Item> => [
  ...outposts.filter(isPinned),
  ...outposts.filter((outpost) => !isPinned(outpost)),
];

/**
 * Computes the new host Outpost id order after dragging `draggedId` before or after `targetId`.
 * Dragging only reorders within the pinned group or within the unpinned group; cross-group or no-op drags return null.
 */
export const reorderedOutpostIdsOf = (
  outposts: ReadonlyArray<OrderableOutpost>,
  draggedId: string,
  targetId: string,
  side: "before" | "after",
): ReadonlyArray<WorkspaceId> | null => {
  if (draggedId === targetId) return null;
  const ordered = outpostOrderOf(outposts);
  const dragged = ordered.find((outpost) => outpost.id === draggedId);
  const target = ordered.find((outpost) => outpost.id === targetId);
  if (dragged === undefined || target === undefined) return null;
  if (isPinned(dragged) !== isPinned(target)) return null;
  const remaining = ordered.filter((outpost) => outpost.id !== draggedId);
  const targetIndex = remaining.findIndex((outpost) => outpost.id === targetId);
  if (targetIndex === -1) return null;
  const insertAt = side === "before" ? targetIndex : targetIndex + 1;
  const next = [...remaining.slice(0, insertAt), dragged, ...remaining.slice(insertAt)].map((outpost) => outpost.id);
  const current = ordered.map((outpost) => outpost.id);
  return next.every((id, index) => id === current[index]) ? null : next;
};

/**
 * Computes the new host Outpost id order after moving `outpostId` one step up or down within its pinned or unpinned
 * group, or null when it is already at that group's edge.
 */
export const movedOutpostIdsOf = (
  outposts: ReadonlyArray<OrderableOutpost>,
  outpostId: WorkspaceId,
  direction: "up" | "down",
): ReadonlyArray<WorkspaceId> | null => {
  const ordered = outpostOrderOf(outposts);
  const index = ordered.findIndex((outpost) => outpost.id === outpostId);
  if (index === -1) return null;
  const neighborIndex = direction === "up" ? index - 1 : index + 1;
  const current = ordered[index];
  const neighbor = ordered[neighborIndex];
  if (current === undefined || neighbor === undefined) return null;
  if (isPinned(current) !== isPinned(neighbor)) return null;
  const next = [...ordered];
  next[index] = neighbor;
  next[neighborIndex] = current;
  return next.map((outpost) => outpost.id);
};
