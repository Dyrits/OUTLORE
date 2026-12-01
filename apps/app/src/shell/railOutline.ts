import { type PlacementRoster, rosterOf } from "./outpostRoster";
import type { Placements } from "./questTree";

/** The normal sidebar quota of quests for each outpost and for quests in no outpost. */
const sidebarQuestLimit = 4;

/** Placement rosters with the current quest revealed, ready for the rail to draw. */
export const railOutlineOf = (
  placements: Placements,
  openMission: string | null,
  openQuests: ReadonlySet<string>,
  limit = sidebarQuestLimit,
) => {
  const rosterOfPlacement = (missions: Placements["borderlands"]): PlacementRoster =>
    rosterOf(missions, { openMission, questLimit: limit });
  return {
    borderlands: rosterOfPlacement(placements.borderlands),
    isQuestOpen: (id: string) => openQuests.has(id),
    outposts: placements.outposts.map((outpost) => ({ ...outpost, roster: rosterOfPlacement(outpost.quests) })),
  };
};
