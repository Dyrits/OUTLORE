import {
  chroniclerOutpostKey,
  type DayText,
  deletedOutpostKey,
  maxUsageDays,
  type UsageDimension,
  type UsageFilter,
  type UsagePeriod,
} from "@outlore/contracts";
import { dayKeyOf, dayStartOf, dayStartOfKey, shiftDays } from "../core/index.ts";
import { questKindTextOf } from "./questVisibility.ts";

// What the usage page reads from (budget-control, Reserves usage page): the local calendar days of a period, and the
// SQL that selects the rows of a breakdown. Dates are local to the computer the service runs on, as the owner reads them.

/** The days a read covers: their texts, and the millisecond bounds, the end excluded. */
export type UsageBounds = {
  readonly days: ReadonlyArray<DayText>;
  readonly firstDay: DayText;
  readonly from: number;
  readonly lastDay: DayText;
  readonly to: number;
};

/**
 * The days of a period at time `now`: the last 7 or 30 including today, or a range with both its days included.
 * Null for a range that is no date, runs backwards, or is longer than `maxUsageDays`.
 */
export const boundsOf = (period: UsagePeriod, now: number): UsageBounds | null => {
  const today = dayStartOf(now);
  const first = period._tag === "Days" ? shiftDays(today, 1 - period.days) : dayStartOfKey(period.from);
  const last = period._tag === "Days" ? today : dayStartOfKey(period.to);
  if (first === null || last === null || first > last) return null;
  const days: DayText[] = [];
  for (let day = first; day <= last; day = shiftDays(day, 1)) days.push(dayKeyOf(day));
  if (days.length > maxUsageDays) return null;
  return { days, firstDay: dayKeyOf(first), from: first, lastDay: dayKeyOf(last), to: shiftDays(last, 1) };
};

/** Where a read finds the quest and the time of the rows it counts: the usage rows' own columns, or another table's. */
type KeyColumns = {
  readonly mission: string;
  readonly time: string;
};

/**
 * The quest a column's mission is reported under: a Companion's spend is the quest's it answered in, so no hidden quest
 * is ever a row of its own (thread-messaging, Mentioning a Companion with @). Budgets read the raw column and do not count it.
 */
const reportedMissionOf = (column: string) =>
  `COALESCE((SELECT p.mission_id FROM companion_threads c JOIN threads p ON p.id = c.parent_thread_id WHERE c.mission_id = ${column}), ${column})`;

/** The usage rows' columns. */
export const usageColumns: KeyColumns = { mission: reportedMissionOf("u.mission_id"), time: "u.ended_at" };

/** A message's columns. */
export const messageColumns: KeyColumns = { mission: reportedMissionOf("x.mission_id"), time: "x.sent_at" };

/** A turn's columns, its quest read through its thread `th`. */
export const turnColumns: KeyColumns = { mission: reportedMissionOf("th.mission_id"), time: "t.ended_at" };

/**
 * The SQL that gives a row its key under a dimension (see `UsageFilter`). The result is spliced into queries as text, so
 * it must stay constant: `dimension` is a closed set decoded at the socket, never a name from the owner. Quests and
 * outposts are read through the `mi` (quest), `qt` (its top thread), and `w` (its outpost) tables of `questJoinsOf`; a
 * harness, model, or account is only known from usage rows, so a read of other rows never selects by them.
 */
export const keyOf = (dimension: UsageDimension, columns: KeyColumns) => {
  const keys = {
    Account: "CASE WHEN u.harness IS NULL THEN '' ELSE u.harness || '/' || COALESCE(u.account_id, '') END",
    Day: `date(${columns.time} / 1000, 'unixepoch', 'localtime')`,
    Harness: "COALESCE(u.harness, '')",
    Model: "COALESCE(u.model, '')",
    // Chronicler's own quest and quests deleted since they spent are no outpost's; a quest in none is in the Borderlands (key empty).
    Outpost: `CASE WHEN mi.id IS NULL THEN '${deletedOutpostKey}' WHEN ${questKindTextOf("chronicler", "mi")} THEN '${chroniclerOutpostKey}' ELSE COALESCE(qt.workspace_id, '') END`,
    Quest: columns.mission,
  } satisfies Record<UsageDimension, string>;
  return keys[dimension];
};

/** The tables that tell a quest's title, kind, and outpost from the mission column `mission`. */
export const questJoinsOf = (mission: string) =>
  `LEFT JOIN missions mi ON mi.id = ${mission}
   LEFT JOIN threads qt ON qt.id = mi.top_thread_id
   LEFT JOIN workspaces w ON w.id = qt.workspace_id`;

/** Whether every filter can select rows that are not usage rows: a quest, an outpost, or a day tells where a message or a turn belongs. */
export const arePlaceFilters = (filters: ReadonlyArray<UsageFilter>) =>
  filters.every(
    (filter) => filter.dimension === "Outpost" || filter.dimension === "Quest" || filter.dimension === "Day",
  );

/**
 * The WHERE of a read over the days of `bounds`, the end excluded, and the filters, one for each dimension (the last
 * wins), with its values to bind in order. `extra` is more constant conditions, which take no value.
 */
export const whereOf = (
  bounds: UsageBounds,
  columns: KeyColumns,
  filters: ReadonlyArray<UsageFilter>,
  extra: ReadonlyArray<string> = [],
) => {
  const chosen = new Map(filters.map((filter) => [filter.dimension, filter.key] as const));
  return {
    params: [bounds.from, bounds.to, ...chosen.values()],
    text: [
      `${columns.time} >= ?`,
      `${columns.time} < ?`,
      ...extra,
      ...[...chosen.keys()].map((dimension) => `${keyOf(dimension, columns)} = ?`),
    ].join(" AND "),
  };
};
