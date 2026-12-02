import type { MissionState, ThreadState, ThreadSummary } from "@outlore/contracts";
import { listedErrandsOf } from "../conversation/errandRoster";
import { borderlandsName, type Choice, type ChoiceKind, type PhoneSelection } from "./phoneSelection";
import type { Placements } from "./questTree";
import { orderOutpostLine } from "./realmSidebar/outpostLineRules";

/** One row of the phone's sheet: what it names, a line under it, its state, and what choosing it selects. */
export type PhoneChoice = {
  readonly choice: Choice;
  /** Whether it is the one chosen now, which the sheet marks. */
  readonly isSelected: boolean;
  /** A key that is the same for the same entry. */
  readonly key: string;
  readonly name: string;
  readonly note: string;
  readonly state: ThreadState | MissionState | null;
};

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/** The most recent activity among a placement's quests, or 0 when it holds none. */
const latestActivityOf = (quests: Placements["borderlands"]): number =>
  quests.reduce((latest, quest) => Math.max(latest, quest.lastActivityAt), 0);

/** The outposts pinned first, then the most recently active as the sidebar's line orders them, then the Borderlands, each with how many quests it holds. */
export const outpostChoicesOf = (placements: Placements, selection: PhoneSelection): ReadonlyArray<PhoneChoice> => {
  const placed = new Map(placements.outposts.map((placement) => [placement.workspace.id, placement] as const));
  const ordered = orderOutpostLine(
    placements.outposts.map(({ quests, workspace }) => ({
      id: workspace.id,
      lastActivityAt: latestActivityOf(quests),
      name: workspace.name,
      pinnedAt: workspace.pinnedAt ?? null,
    })),
    placements.outposts.length,
  ).all;
  return [
    ...ordered.flatMap(({ id, pinnedAt }): ReadonlyArray<PhoneChoice> => {
      const placement = placed.get(id);
      if (placement === undefined) return [];
      const { quests, workspace } = placement;
      const count = countOf(quests.length, "quest");
      return [
        {
          choice: { kind: "outpost", outpost: { id: workspace.id, name: workspace.name } },
          isSelected: selection.outpost?.id === workspace.id,
          key: workspace.id,
          name: workspace.name,
          note: pinnedAt === null ? count : `Pinned · ${count}`,
          state: null,
        },
      ];
    }),
    {
      choice: { kind: "outpost", outpost: { id: null, name: borderlandsName } },
      isSelected: selection.outpost !== null && selection.outpost.id === null,
      key: "borderlands",
      name: borderlandsName,
      note: `Quests with no outpost · ${countOf(placements.borderlands.length, "quest")}`,
      state: null,
    },
  ];
};

/** The quests of the chosen outpost, newest activity first as the sidebar lists them; none while no outpost is chosen. */
export const questChoicesOf = (placements: Placements, selection: PhoneSelection): ReadonlyArray<PhoneChoice> => {
  const { outpost } = selection;
  if (outpost === null) return [];
  const quests =
    outpost.id === null
      ? placements.borderlands
      : (placements.outposts.find(({ workspace }) => workspace.id === outpost.id)?.quests ?? []);
  return quests.map(
    (quest): PhoneChoice => ({
      choice: { id: quest.id, kind: "quest" },
      isSelected: quest.id === selection.quest,
      key: quest.id,
      name: quest.title,
      note: countOf(Math.max(quest.threadCount - 1, 0), "errand"),
      state: quest.state,
    }),
  );
};

/** The errands of the chosen quest that are not archived, ranked as the sidebar ranks them. */
export const errandChoicesOf = (
  threads: ReadonlyArray<ThreadSummary>,
  selection: PhoneSelection,
): ReadonlyArray<PhoneChoice> =>
  listedErrandsOf(threads).map(
    (thread): PhoneChoice => ({
      choice: { id: thread.id, kind: "errand" },
      isSelected: thread.id === selection.errand,
      key: thread.id,
      name: thread.title,
      note: thread.depth > 1 ? "Errand of an errand" : "Errand",
      state: thread.shownState,
    }),
  );

/** The title a sheet carries for what it chooses. */
export const choiceTitleOf = (kind: ChoiceKind, selection: PhoneSelection, questTitle: string | null): string => {
  if (kind === "outpost") return "Choose an outpost";
  if (kind === "quest") return `Choose a quest in ${selection.outpost?.name ?? borderlandsName}`;
  return `Choose an errand in ${questTitle ?? "the quest"}`;
};

/** The creation row that opens a sheet: what it names and where it makes it. */
export type PhoneCreation = { readonly name: string; readonly note: string };

/** The row that opens each sheet: it makes an outpost, a quest in the chosen outpost, or an errand of the chosen quest. */
export const creationOf = (kind: ChoiceKind, selection: PhoneSelection, questTitle: string | null): PhoneCreation => {
  if (kind === "outpost") return { name: "New outpost", note: "Name a folder or a repository" };
  if (kind === "quest") return { name: "New quest", note: `In ${selection.outpost?.name ?? borderlandsName}` };
  return { name: "New errand", note: `In ${questTitle ?? "the quest"}` };
};
