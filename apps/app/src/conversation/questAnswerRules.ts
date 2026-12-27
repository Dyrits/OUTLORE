import type { Mentionable, Message, MissionSummary, QuestAnswer } from "@outlore/contracts";
import { namedReferencesOf } from "../ui/chipPlaces";

// Pure rules for quest answer headers in channels and the per-quest "Send answers to the Outpost" switch (Task 31).

/** Structured header parts for a quest's settled answer posted in its channel. */
export type QuestAnswerHeaderParts = {
  readonly followUp: {
    readonly excerpt: string;
    readonly label: string;
    readonly messageId: NonNullable<QuestAnswer["answers"]>["messageId"];
  } | null;
  readonly missionId: QuestAnswer["missionId"];
  readonly title: string;
};

/** Derives the clickable header parts for a quest answer message. */
export const questAnswerHeaderOf = (
  answer: QuestAnswer,
  mentionables: ReadonlyArray<Mentionable> | null = null,
): QuestAnswerHeaderParts => {
  const excerpt = answer.answers === null ? "" : namedReferencesOf(answer.answers.excerpt, mentionables);
  return {
    followUp:
      answer.answers === null
        ? null
        : { excerpt, label: ` · answers "${excerpt}"`, messageId: answer.answers.messageId },
    missionId: answer.missionId,
    title: answer.title,
  };
};

/** Whether a channel message is a quest's settled answer, which draws as an agent reply under a quest header. */
export const isQuestAnswerMessage = (
  message: Pick<Message, "questAnswer">,
): message is Pick<Message, "questAnswer"> & { readonly questAnswer: QuestAnswer } =>
  message.questAnswer !== undefined && message.questAnswer !== null;

/** Label and state of the per-quest switch in the quest menu. */
export const sendAnswersSwitchOf = (mission: Pick<MissionSummary, "isAnsweringChannel" | "ritual" | "state">) => ({
  isOn: mission.isAnsweringChannel ?? true,
  isVisible: mission.ritual === null && mission.state !== "Archived",
  label: "Send answers to the Outpost",
});
