/** Every mission not archived, unfiltered: the dashboard's questions and the permissions filter use it. */
export const allMissions = {
  _tag: "ListMissions",
  isArchived: false,
  search: null,
  state: null,
  workspaceId: null,
} as const;

/** Every active mission with Rituals included, for the sidebar and the channel's Quests and Rituals tabs. */
export const listedMissions = {
  _tag: "ListMissions",
  includeRituals: true,
  isArchived: false,
  search: null,
  state: null,
  workspaceId: null,
} as const;

/** Every archived mission, for the History tab when the owner shows archived quests. */
export const archivedMissions = {
  _tag: "ListMissions",
  isArchived: true,
  search: null,
  state: null,
  workspaceId: null,
} as const;
