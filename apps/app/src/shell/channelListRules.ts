import type { MissionState, MissionSummary, RitualCard, RitualRunState } from "@outlore/contracts";
import { shortAgoOf } from "../foundation/formatting";
import { stateLabels } from "../foundation/theme";
import type { MenuAction } from "../ui/actionMenu";
import { inboxPreviewLineOf } from "./inboxRowRules";

// What the rows of an Outpost's Quests and Rituals lists say under their titles and mark themselves with.

/** A quest's row note: the Companion's latest words, else the owner's, else how the quest stands. */
export const questNoteOf = ({ lastExchange, state }: Pick<MissionSummary, "lastExchange" | "state">): string =>
  inboxPreviewLineOf({ preview: lastExchange.reply ?? lastExchange.owner }) ?? stateLabels[state];

/** What a quest's row menu offers: its mark as done or not, and the way to remove it. */
export const questMenuActionsOf = (
  { isEmpty, state }: Pick<MissionSummary, "isEmpty" | "state">,
  act: {
    readonly archive: () => void;
    readonly markDone: () => void;
    readonly markNotDone: () => void;
  },
): [done: MenuAction, remove: MenuAction] => [
  state === "Fulfilled"
    ? { label: "Mark as not done", onPress: act.markNotDone }
    : { label: "Mark as done", onPress: act.markDone },
  { label: isEmpty ? "Delete quest" : "Archive quest", onPress: act.archive },
];

const runVerbs = {
  Done: "ran",
  Failed: "failed",
  Interrupted: "interrupted",
} as const satisfies Record<Exclude<RitualRunState, "Underway">, string>;

/**
 * How a Ritual stands: that it needs the owner, else how its last run went and how long ago, such as "failed 2h ago".
 */
export const ritualRunNoteOf = (
  { lastRunAt, lastRunState }: Pick<RitualCard, "lastRunAt" | "lastRunState">,
  state: MissionState,
  now: number,
): string => {
  if (state === "Attention") return "needs you";
  if (lastRunState === "Underway") return "running";
  if (lastRunState === null || lastRunAt === null) return "not run yet";
  const age = shortAgoOf(lastRunAt, now);
  return `${runVerbs[lastRunState]} ${age === "now" ? "just now" : `${age} ago`}`;
};

/** The state whose mark a Ritual's row carries: that it needs the owner, else failed or underway as its last run is. */
export const ritualMarkStateOf = (
  { lastRunState }: Pick<RitualCard, "lastRunState">,
  state: MissionState,
): MissionState => {
  if (state === "Attention") return "Attention";
  // A ring: nothing is going on.
  return lastRunState === "Failed" || lastRunState === "Underway" ? lastRunState : "Fresh";
};

// Under this width a Ritual row's name would be squeezed out by its controls.
const stackedUnder = 520;

/** Whether Run now and the switch stand under a Ritual's name: on a phone, or in a list measured as too narrow. */
export const isRitualRowStacked = ({ isTouch, width }: { isTouch: boolean; width: number }): boolean =>
  isTouch || (width > 0 && width < stackedUnder);
