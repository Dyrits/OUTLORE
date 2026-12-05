import type { MissionState, MissionSummary } from "@outlore/contracts";
import { inOutpostOf } from "../outpostRoster";
import type { PanelRow } from "../panelList";

// What the quest column decides with: the rows of its list, and whether its open quest is gone (realm-workspaces, task 04).

/** One quest of the column's list as a panel row: its state for the group, its latest reply for the news. */
const questRowOf = (mission: MissionSummary): PanelRow => ({
  at: mission.lastActivityAt,
  id: mission.id,
  news: mission.lastExchange.reply,
  status: mission.state,
  title: mission.title,
});

/**
 * The Outpost's quests as the column's rows: the active ones and the archived ones, quests only, Rituals left out. The
 * archived ones are given only while the list shows Archived.
 */
export const questRowsOf = (
  active: ReadonlyArray<MissionSummary>,
  archived: ReadonlyArray<MissionSummary>,
  outpostId: string | null,
): ReadonlyArray<PanelRow> => [
  ...inOutpostOf(active, outpostId, "Quest").map(questRowOf),
  ...inOutpostOf(archived, outpostId, "Quest").map(questRowOf),
];

/**
 * The states of the Outpost's quests, which the Quests notch and the channel's own mark are drawn from: this Outpost's
 * quests alone, Rituals left out, as the column's list holds them, never the whole host's.
 */
export const questStatesOf = (
  missions: ReadonlyArray<MissionSummary>,
  outpostId: string | null,
): ReadonlyArray<{ readonly state: MissionState }> =>
  inOutpostOf(missions, outpostId, "Quest").map(({ state }) => ({ state }));

/** The service's answer to reading a quest that no longer exists. */
export const goneQuestAnswer = "No such mission.";

/** Whether an open quest no longer exists, from the failure its own read answered with. */
export const isQuestGone = (error: string | null): boolean => error === goneQuestAnswer;
