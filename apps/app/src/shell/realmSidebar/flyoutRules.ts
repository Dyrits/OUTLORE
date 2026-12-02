import type { MissionSummary, WorkspaceId } from "@outlore/contracts";
import type { OutpostLineItem } from "./outpostLineRules";

/** What a flyout over the panes lists: one Outpost's quests, the Borderlands' quests, or the Rituals of the Realm. */
export type FlyoutTarget =
  | { readonly id: WorkspaceId; readonly kind: "outpost" }
  | { readonly kind: "borderlands" }
  | { readonly kind: "rituals" };

/** The quests a flyout shows and how many there are in all. */
export type FlyoutMissions = { readonly items: ReadonlyArray<MissionSummary>; readonly total: number };

const isInFlyout = (mission: MissionSummary, target: FlyoutTarget): boolean => {
  if (target.kind === "rituals") return mission.ritual !== null;
  if (target.kind === "borderlands") return mission.workspaceId === null && mission.ritual === null;
  return mission.workspaceId === target.id;
};

/** The most recently active quests of a flyout, at most `limit`, with the count of all of them. */
export const flyoutMissionsOf = (
  missions: ReadonlyArray<MissionSummary>,
  target: FlyoutTarget,
  limit = 8,
): FlyoutMissions => {
  const all = missions
    .filter((mission) => isInFlyout(mission, target))
    .sort((current, next) => next.lastActivityAt - current.lastActivityAt || current.title.localeCompare(next.title));
  return { items: all.slice(0, limit), total: all.length };
};

/** Whether two flyout targets are the same place. */
export const isSameFlyoutTarget = (current: FlyoutTarget, next: FlyoutTarget | null): boolean => {
  if (next === null || current.kind !== next.kind) return false;
  return current.kind !== "outpost" || (next.kind === "outpost" && current.id === next.id);
};

/** The heading of a flyout: the Outpost's name, the Borderlands, or the Rituals. */
export const flyoutTitleOf = (target: FlyoutTarget, outposts: ReadonlyArray<OutpostLineItem>): string => {
  if (target.kind === "borderlands") return "Borderlands";
  if (target.kind === "rituals") return "Rituals";
  return outposts.find((outpost) => outpost.id === target.id)?.name ?? "Outpost";
};
