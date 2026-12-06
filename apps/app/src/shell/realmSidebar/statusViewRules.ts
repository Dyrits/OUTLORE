import type { StatusRow } from "@outlore/contracts";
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
