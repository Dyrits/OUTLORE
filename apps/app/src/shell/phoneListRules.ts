import type { MissionState, MissionSummary, WorkspaceId } from "@outlore/contracts";
import { countedOf } from "../foundation/countLabels";
import { inOutpostOf } from "../foundation/outpostFilter";
import { stateLabels } from "../foundation/theme";
import { latestFirstOf } from "./questRecency";
import { outpostOrderOf } from "./realmSidebar";

// What the phone's Outposts and Quests tabs and an Outpost's quest list show, from quests and Outposts. Rituals are not
// quests here; they are listed on their Outpost's channel.

/** The name the Borderlands carry on the phone. */
export const borderlandsName = "Borderlands";

/** Where a quest stands for the owner, in the order the Quests tab lists them. */
export type QuestStatus = "needs" | "underway" | "resting" | "done";

const statusTitles: Record<QuestStatus, string> = {
  done: "Fulfilled",
  needs: "Needs you",
  resting: "Resting",
  underway: "Underway",
};

const statusOrder: ReadonlyArray<QuestStatus> = ["needs", "underway", "resting", "done"];

const statuses: Record<MissionState, QuestStatus> = {
  Archived: "done",
  Attention: "needs",
  Failed: "needs",
  Fresh: "resting",
  Fulfilled: "done",
  Resting: "resting",
  Stopped: "resting",
  Underway: "underway",
  Waiting: "underway",
};

/** The status a quest's state falls under. */
export const questStatusOf = (state: MissionState): QuestStatus => statuses[state];

/** An Outpost as the phone lists it. */
export type ListedOutpost = {
  readonly id: WorkspaceId;
  readonly name: string;
  readonly pinnedAt?: number | null | undefined;
};

/** One row of the Outposts tab; `id` is null for the Borderlands. */
export type OutpostRow = {
  readonly id: WorkspaceId | null;
  readonly isPinned: boolean;
  /** The states to mark the row with: that something needs the owner, that something runs. */
  readonly marks: ReadonlyArray<MissionState>;
  readonly name: string;
  readonly note: string;
};

const questsOf = (missions: ReadonlyArray<MissionSummary>, outpostId: string | null) =>
  inOutpostOf(missions, outpostId, "Quest");

const rowOf = (
  missions: ReadonlyArray<MissionSummary>,
  outpost: { readonly id: WorkspaceId | null; readonly name: string; readonly isPinned: boolean },
): OutpostRow => {
  const quests = questsOf(missions, outpost.id);
  const needs = quests.filter((quest) => questStatusOf(quest.state) === "needs").length;
  const isRunning = quests.some((quest) => questStatusOf(quest.state) === "underway");
  const counted = countedOf(quests.length, "quest");
  const parts = [
    ...(outpost.isPinned ? ["Pinned"] : []),
    needs === 0 ? counted : `${counted}, ${needs} ${needs === 1 ? "needs" : "need"} you`,
  ];
  const marks: Array<MissionState> = [
    ...(needs === 0 ? [] : ["Attention" as const]),
    ...(isRunning ? ["Underway" as const] : []),
  ];
  return { ...outpost, marks, note: parts.join(", ") };
};

/** What a row of the Outposts tab is called aloud: its name and note, and that something runs, which only a mark shows. */
export const outpostLabelOf = ({ marks, name, note }: OutpostRow) =>
  [`${name}. ${note}`, ...(marks.includes("Underway") ? ["underway"] : [])].join(", ");

/** The Outposts tab's rows: the Outposts in the sidebar's order, then the Borderlands. */
export const outpostRowsOf = (
  outposts: ReadonlyArray<ListedOutpost>,
  missions: ReadonlyArray<MissionSummary>,
): ReadonlyArray<OutpostRow> => [
  ...outpostOrderOf(outposts).map((outpost) =>
    rowOf(missions, { id: outpost.id, isPinned: (outpost.pinnedAt ?? null) !== null, name: outpost.name }),
  ),
  rowOf(missions, { id: null, isPinned: false, name: borderlandsName }),
];

/** How the Quests tab groups its rows. */
export type QuestGrouping = "status" | "outpost";

/** One quest of the Quests tab, with what its row says under the title. */
export type QuestRow = { readonly note: string; readonly quest: MissionSummary };

/** A titled group of quest rows; `id` tells it apart, since two Outposts may share a name. */
export type QuestGroup = { readonly id: string; readonly rows: ReadonlyArray<QuestRow>; readonly title: string };

/**
 * The Quests tab's groups, latest first in each, keeping the quests whose title holds `search`. By status a row names
 * its Outpost; by Outpost, in the sidebar's order, it names its state. A group with nothing in it is left out.
 */
export const questGroupsOf = (
  missions: ReadonlyArray<MissionSummary>,
  outposts: ReadonlyArray<ListedOutpost>,
  { grouping, search }: { readonly grouping: QuestGrouping; readonly search: string },
): ReadonlyArray<QuestGroup> => {
  const wanted = search.trim().toLowerCase();
  const quests = latestFirstOf(
    missions.filter((mission) => mission.ritual === null && mission.title.toLowerCase().includes(wanted)),
  );
  const names = new Map<string, string>(outposts.map((outpost) => [outpost.id, outpost.name]));
  const groups: ReadonlyArray<QuestGroup> =
    grouping === "status"
      ? statusOrder.map((status) => ({
          id: status,
          rows: quests
            .filter((quest) => questStatusOf(quest.state) === status)
            .map((quest) => ({
              note: quest.workspaceId === null ? borderlandsName : (names.get(quest.workspaceId) ?? "Outpost"),
              quest,
            })),
          title: statusTitles[status],
        }))
      : [...outpostOrderOf(outposts), { id: null, name: borderlandsName }].map((outpost) => ({
          id: outpost.id ?? "borderlands",
          rows: quests
            .filter((quest) => quest.workspaceId === outpost.id)
            .map((quest) => ({ note: stateLabels[quest.state], quest })),
          title: outpost.name,
        }));
  return groups.filter((group) => group.rows.length > 0);
};
