/** The tabs of a channel's pane: the one list, which the type derives from and a saved tab is checked against. */
export const channelTabNames = ["Missives", "Quests", "Outpost", "Rituals", "History", "Companions"] as const;

/** One tab of a channel's pane. */
export type ChannelTab = (typeof channelTabNames)[number];
