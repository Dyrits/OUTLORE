import type { MissionState } from "@outlore/contracts";
import { oneLineOf } from "../../conversation/replyLineLabels";

/** One quest or errand as a panel list draws it. */
export type PanelRow = {
  readonly id: string;
  readonly title: string;
  readonly status: MissionState;
  /** The latest news, or null where there is none. */
  readonly news: string | null;
  /** When the row was last active, in milliseconds. */
  readonly at: number;
  /** A second small label, such as the quest of an errand. */
  readonly context?: string;
};

const statusRanks = {
  Archived: 8,
  Attention: 1,
  Failed: 0,
  Fresh: 6,
  Fulfilled: 7,
  Resting: 2,
  Stopped: 5,
  Underway: 3,
  Waiting: 4,
} as const satisfies Record<MissionState, number>;

/** Every status in the order its group stands in a panel list, the most urgent first (mission-tracking, Mission state). */
export const statusOrder: ReadonlyArray<MissionState> = (Object.keys(statusRanks) as Array<MissionState>).sort(
  (current, next) => statusRanks[current] - statusRanks[next],
);

/** The rows of one status, the latest first, and whether the group is drawn folded. */
export type StatusGroup = {
  readonly status: MissionState;
  readonly rows: ReadonlyArray<PanelRow>;
  readonly isFolded: boolean;
};

/** What decides which rows a panel list shows: the owner's shown and folded statuses and the text searched for. */
export type StatusView = {
  readonly shownStatuses: ReadonlyArray<MissionState>;
  readonly foldedStatuses: ReadonlyArray<MissionState>;
  readonly search: string;
};

const sampleOf = (search: string) => search.trim().toLowerCase();

/**
 * The groups of a panel list: one per shown status that holds a row matching the search, in urgency order. A search
 * unfolds every group, so that no match stays out of sight.
 */
export const statusGroupsOf = (
  rows: ReadonlyArray<PanelRow>,
  { foldedStatuses, search, shownStatuses }: StatusView,
): ReadonlyArray<StatusGroup> => {
  const sample = sampleOf(search);
  const matching = rows.filter((row) => row.title.toLowerCase().includes(sample));
  return statusOrder.flatMap((status) => {
    if (!shownStatuses.includes(status)) return [];
    const grouped = matching.filter((row) => row.status === status).sort((current, next) => next.at - current.at);
    if (grouped.length === 0) return [];
    return [{ isFolded: sample === "" && foldedStatuses.includes(status), rows: grouped, status }];
  });
};

/**
 * Why a panel list has no group to draw: it was given no row, the status of every row is hidden, or the search matches
 * none; null while there is a group.
 */
export const panelEmptinessOf = (
  rows: ReadonlyArray<PanelRow>,
  view: StatusView,
): "no-rows" | "all-hidden" | "no-match" | null => {
  if (rows.length === 0) return "no-rows";
  if (!rows.some((row) => view.shownStatuses.includes(row.status))) return "all-hidden";
  return statusGroupsOf(rows, view).length === 0 ? "no-match" : null;
};

const newsLength = 90;

/** The latest news of a row: the first line of a text that says something, cut to 90 characters; null without one. */
export const newsOf = (text: string | null): string | null => {
  const line = (text ?? "")
    .split("\n")
    .map(oneLineOf)
    .find((candidate) => candidate !== "");
  if (line === undefined) return null;
  return line.length > newsLength ? `${line.slice(0, newsLength - 1)}…` : line;
};
