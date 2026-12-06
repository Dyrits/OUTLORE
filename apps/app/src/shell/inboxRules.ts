import type { InboxRow, InboxRowKind, MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import type { ChronicleTarget } from "../conversation/chronicleTarget";

const staticLabels = {
  BudgetHold: "Budget reached",
  ChatterHold: "Paused",
  Failure: "Failed",
  MissingFolder: "Folder missing",
  Question: "Asks you",
  Suggestion: "Asks where this goes",
} as const satisfies Record<Exclude<InboxRowKind, "Unread">, string>;

/** The short phrase explaining why an Inbox row is waiting on the owner (task 24). */
export const inboxLabelOf = (row: Pick<InboxRow, "count" | "kind">): string =>
  row.kind === "Unread" ? `${row.count} new` : staticLabels[row.kind];

/** The scroll target handed to `ChronicleTargetContext` when opening an Inbox row, or null when none applies. */
export const inboxTargetOf = (row: Pick<InboxRow, "messageId" | "questionId" | "threadId">): ChronicleTarget | null =>
  row.messageId !== null || row.questionId !== null
    ? { messageId: row.messageId, questionId: row.questionId, threadId: row.threadId, waitingAt: null }
    : null;

/** What opening one Inbox row navigates to: a channel, a quest, or an errand. */
export type InboxDestination =
  | { readonly kind: "channel"; readonly outpostId: WorkspaceId | null }
  | { readonly kind: "quest"; readonly missionId: MissionId; readonly target: ChronicleTarget | null }
  | {
      readonly kind: "errand";
      readonly missionId: MissionId;
      readonly target: ChronicleTarget | null;
      readonly threadId: ThreadId;
    };

/**
 * Resolves where clicking an Inbox row goes from the Realm's listed quests: a row whose mission is not among the
 * Realm's owner quests belongs to an Outpost or Borderlands channel; otherwise it opens the quest or its errand.
 */
export const inboxDestinationOf = (
  row: InboxRow,
  ownerMissions: ReadonlyArray<{ readonly id: MissionId; readonly topThreadId: ThreadId }>,
): InboxDestination => {
  const mission = ownerMissions.find((candidate) => candidate.id === row.missionId);
  if (mission === undefined) return { kind: "channel", outpostId: row.outpostId };
  const target = inboxTargetOf(row);
  if (mission.topThreadId === row.threadId) return { kind: "quest", missionId: row.missionId, target };
  return { kind: "errand", missionId: row.missionId, target, threadId: row.threadId };
};
