import type { Message, MissionId } from "@outlore/contracts";

// Pure rules for forwarded-message marks under owner messages in channels and quests (Task 36, ADR 0033).

/** What small mark sits beneath an owner message that was forwarded. */
export type ForwardMark =
  | { readonly kind: "to"; readonly missionId: MissionId; readonly prefix: string; readonly title: string }
  | { readonly kind: "from"; readonly text: string };

/** Derives the forward mark for a message, or null when it was not forwarded. */
export const forwardMarkOf = (message: Pick<Message, "forwardedFrom" | "forwardedTo">): ForwardMark | null => {
  if (message.forwardedTo != null) {
    return {
      kind: "to",
      missionId: message.forwardedTo.missionId,
      prefix: "Forwarded to ",
      title: message.forwardedTo.title,
    };
  }
  if (message.forwardedFrom != null) {
    return {
      kind: "from",
      text: `Forwarded from ${message.forwardedFrom.outpostName}`,
    };
  }
  return null;
};
