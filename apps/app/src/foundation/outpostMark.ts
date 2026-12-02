import type { MissionState } from "@outlore/contracts";

/** What an outpost's mark can be: it has no status of its own, so only what its active quests show (CHG-0599). */
export type OutpostMark = "Attention" | "Failed" | "Fulfilled" | "Resting" | "Underway" | "Waiting";

/** The marks in the order they win, most urgent first. */
const marks = ["Failed", "Attention", "Underway", "Waiting", "Resting"] as const satisfies ReadonlyArray<OutpostMark>;

/**
 * An outpost’s mark is derived from its quests: Failed, Attention, Underway, Waiting, then Resting take priority in that order.
 * When every unarchived quest is fulfilled, the outpost is Fulfilled; an empty outpost has no mark.
 */
export const outpostMarkOf = (states: ReadonlyArray<MissionState>): OutpostMark | null =>
  marks.find((mark) => states.includes(mark)) ??
  (states.includes("Fulfilled") && states.every((state) => state === "Fulfilled" || state === "Archived")
    ? "Fulfilled"
    : null);
