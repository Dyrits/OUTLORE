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
  // The Rituals of an Outpost are listed by the Rituals flyout, so their runs are no errands of the Outpost's quests.
  return mission.workspaceId === target.id && mission.ritual === null;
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

/** The label of the row that opens all the Rituals when the flyout shows `shown` of `total`, or null when it shows them all. */
export const seeAllLabelOf = (total: number, shown: number): string | null =>
  total > shown ? `See all ${total} Rituals` : null;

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

/** What the sidebar can do from a flyout, for each place a flyout lists. */
export type FlyoutHandlers = {
  readonly onNewQuestInBorderlands?: (() => void) | undefined;
  readonly onNewQuestInOutpost: (outpostId: WorkspaceId) => void;
  readonly onNewRitualInOutpost?: ((outpostId: WorkspaceId) => void) | undefined;
  readonly onOpenBorderlands?: (() => void) | undefined;
  readonly onOpenChannel: (outpostId: WorkspaceId) => void;
  readonly onPinOutpost?: ((outpostId: WorkspaceId, isPinned: boolean) => void) | undefined;
  /** Opens the Workshop, where the Realm's Realms section lists all its Rituals. */
  readonly onSeeRituals?: (() => void) | undefined;
};

/** The actions one flyout offers, each left out when it is not given or its place has no such action. */
export type FlyoutActions = {
  readonly onNewQuest?: (() => void) | undefined;
  readonly onNewRitual?: (() => void) | undefined;
  readonly onOpenChannel?: (() => void) | undefined;
  readonly onSeeAll?: (() => void) | undefined;
  readonly onTogglePin?: (() => void) | undefined;
};

/** The actions of a flyout, aimed at the place it lists; the Rituals of a Realm are no one place, so theirs offers only to see them all. */
export const flyoutActionsOf = (target: FlyoutTarget, handlers: FlyoutHandlers, isPinned: boolean): FlyoutActions => {
  if (target.kind === "rituals") return { onSeeAll: handlers.onSeeRituals };
  if (target.kind === "borderlands") {
    return { onNewQuest: handlers.onNewQuestInBorderlands, onOpenChannel: handlers.onOpenBorderlands };
  }
  const { id } = target;
  const { onNewQuestInOutpost, onNewRitualInOutpost, onOpenChannel, onPinOutpost } = handlers;
  return {
    onNewQuest: () => onNewQuestInOutpost(id),
    onNewRitual: onNewRitualInOutpost === undefined ? undefined : () => onNewRitualInOutpost(id),
    onOpenChannel: () => onOpenChannel(id),
    onTogglePin: onPinOutpost === undefined ? undefined : () => onPinOutpost(id, !isPinned),
  };
};
