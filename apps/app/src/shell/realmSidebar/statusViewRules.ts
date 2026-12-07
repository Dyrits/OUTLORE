import type { MissionId, StatusRow, ThreadId } from "@outlore/contracts";
import { newsOf, type PanelRow } from "../panelList";

/** The secondary context line for one Status view row: Outpost name (or Borderlands), plus quest title for errands. */
export const statusRowContextOf = (row: Pick<StatusRow, "isErrand" | "outpostName" | "questTitle">): string => {
  const place = row.outpostName ?? "Borderlands";
  return row.isErrand ? `${place} · ${row.questTitle}` : place;
};

/** Converts a service `StatusRow` into a `PanelList` row with no status dot and its Outpost/quest context. */
export const panelRowOfStatusRow = (row: StatusRow): PanelRow => ({
  at: row.at,
  context: statusRowContextOf(row),
  id: row.threadId,
  news: newsOf(row.news),
  status: row.status,
  title: row.title,
});

/**
 * Selects the current Status view row ID: when an errand is open, its `activeThreadId`; when a quest is open
 * (`activeThreadId` is null), the non-errand row matching `activeMissionId`.
 */
export const selectedStatusRowIdOf = (
  rows: ReadonlyArray<Pick<StatusRow, "isErrand" | "missionId" | "threadId">>,
  activeMissionId: MissionId | null,
  activeThreadId: ThreadId | null,
): ThreadId | null => {
  if (activeThreadId !== null) return activeThreadId;
  if (activeMissionId === null) return null;
  return rows.find((row) => !row.isErrand && row.missionId === activeMissionId)?.threadId ?? null;
};
