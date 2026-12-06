import type { MissionId, WorkspaceId } from "@outlore/contracts";
import { createContext, useContext } from "react";

/** What the Ritual form opened over the conversation area works on (CHG-0643): a new Ritual, or one to edit. */
export type RitualFormTarget =
  /**
   * A new Ritual: in the outpost of its "+ Ritual" or "+ New Ritual", or of the quest it is scheduled from, when there
   * is one. The Outpost is named by path when it has a folder and by id when it does not, so one tied to no folder
   * keeps its place instead of the Borderlands.
   */
  | { kind: "create"; originMissionId: MissionId | null; outpostId: WorkspaceId | null; outpostPath: string | null }
  /** The Ritual whose mission is named; editing keeps its outpost, and the form leaves it to the saved one. */
  | { kind: "edit"; missionId: MissionId };

/**
 * The key that remounts the Ritual form whenever its target changes, so pressing "+ Ritual" on another Outpost or
 * quest while the sidebar stays open beside the form never keeps the previous target's `outpostId` or `workspacePath`.
 */
export const ritualFormKeyOf = (
  ritualId: string | null,
  target: Extract<RitualFormTarget, { kind: "create" }> | null,
): string =>
  ritualId !== null
    ? `edit:${ritualId}`
    : target === null
      ? "create"
      : `create:${target.originMissionId ?? ""}:${target.outpostId ?? ""}:${target.outpostPath ?? ""}`;

/** Opening the middle-panel Ritual form, owned by the window's location. */
export const RitualFormNavigation = createContext<{ open: (target: RitualFormTarget) => void }>({
  open: () => {},
});

/** Tells the window to open the Ritual form over the conversation area. */
export const useRitualFormNavigation = () => useContext(RitualFormNavigation);
