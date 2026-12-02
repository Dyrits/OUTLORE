import type { MissionSummary, WorkspaceChoice, WorkspaceId } from "@outlore/contracts";

/** One Outpost summarized for ordering and filtering on the sidebar's Outposts line. */
export type OutpostLineItem = {
  readonly id: WorkspaceId;
  readonly lastActivityAt: number;
  readonly name: string;
  readonly pinnedAt: number | null;
};

/** The ordered Outposts line split into the visible row, the overflow count, and the full sorted list. */
export type OutpostLineOrder = {
  readonly all: ReadonlyArray<OutpostLineItem>;
  readonly overflowCount: number;
  readonly visible: ReadonlyArray<OutpostLineItem>;
};

const compareByNameThenId = (current: OutpostLineItem, next: OutpostLineItem): number => {
  const nameOrder = current.name.localeCompare(next.name);
  return nameOrder !== 0 ? nameOrder : current.id.localeCompare(next.id);
};

const compareOutposts = (current: OutpostLineItem, next: OutpostLineItem): number => {
  const currentPinned = current.pinnedAt;
  const nextPinned = next.pinnedAt;
  if (currentPinned !== null && nextPinned === null) return -1;
  if (currentPinned === null && nextPinned !== null) return 1;
  if (currentPinned !== null && nextPinned !== null) {
    if (currentPinned !== nextPinned) return nextPinned - currentPinned;
    return compareByNameThenId(current, next);
  }
  if (current.lastActivityAt !== next.lastActivityAt) return next.lastActivityAt - current.lastActivityAt;
  return compareByNameThenId(current, next);
};

/** Orders pinned Outposts first (newest pin first), then unpinned by recent activity, and caps the visible row. */
export const orderOutpostLine = (outposts: ReadonlyArray<OutpostLineItem>, maxVisible = 4): OutpostLineOrder => {
  const limit = Math.max(0, Math.floor(maxVisible));
  const all = [...outposts].sort(compareOutposts);
  const visible = all.slice(0, limit);
  const overflowCount = Math.max(0, all.length - visible.length);
  return { all, overflowCount, visible };
};

/** Filters Outposts by a case-insensitive substring match against each Outpost's name. */
export const filterOutposts = (
  outposts: ReadonlyArray<OutpostLineItem>,
  query: string,
): ReadonlyArray<OutpostLineItem> => {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return outposts;
  return outposts.filter((outpost) => outpost.name.toLowerCase().includes(needle));
};

/** Builds Outpost line items by pairing each Outpost with the latest activity time among its quests. */
export const outpostLineItemsOf = (
  outposts: ReadonlyArray<WorkspaceChoice>,
  missions: ReadonlyArray<MissionSummary>,
): ReadonlyArray<OutpostLineItem> => {
  const latestByOutpost = new Map<WorkspaceId, number>();
  for (const mission of missions) {
    if (mission.workspaceId === null) continue;
    const existing = latestByOutpost.get(mission.workspaceId) ?? 0;
    if (mission.lastActivityAt > existing) latestByOutpost.set(mission.workspaceId, mission.lastActivityAt);
  }
  return outposts.map((outpost) => ({
    id: outpost.id,
    lastActivityAt: latestByOutpost.get(outpost.id) ?? 0,
    name: outpost.name,
    pinnedAt: outpost.pinnedAt ?? null,
  }));
};

/** Selects pinned quests ordered by most recent pin first, with a deterministic title tiebreak. */
export const pinnedQuestsOf = (missions: ReadonlyArray<MissionSummary>): ReadonlyArray<MissionSummary> =>
  missions
    .filter((mission) => mission.pinnedAt !== null && mission.pinnedAt !== undefined)
    .sort((current, next) => {
      const currentPinned = current.pinnedAt ?? 0;
      const nextPinned = next.pinnedAt ?? 0;
      if (currentPinned !== nextPinned) return nextPinned - currentPinned;
      const titleOrder = current.title.localeCompare(next.title);
      return titleOrder !== 0 ? titleOrder : current.id.localeCompare(next.id);
    });
