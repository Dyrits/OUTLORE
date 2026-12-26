import type { MissionDetail } from "@outlore/contracts";
import { hasErrandActions } from "./errandHeaderRules";
import { sendAnswersSwitchOf } from "./questAnswerRules";

// Which actions a thread's heading offers, on every window: Mark as done beside the title, and the rest in its menu.

/** One entry of the heading's menu: what it does, its words and, for a switch, whether it is on. */
export type QuestMenuEntry = {
  readonly id: "rename" | "endQuest" | "endErrand" | "newQuest" | "newErrand" | "answers";
  readonly isChecked?: boolean;
  readonly label: string;
};

/**
 * The actions of a thread's heading. A quest's own thread ends the quest and an errand ends itself; a Ritual and an
 * archived quest end neither here. `isDone` is null where there is nothing to mark. `isBusy` holds back ending a quest
 * while another ending is under way.
 */
export const questActionsOf = (
  detail: MissionDetail,
  { canStartErrand, canStartQuest, isBusy }: { canStartErrand: boolean; canStartQuest: boolean; isBusy: boolean },
): { readonly isDone: boolean | null; readonly isOwnQuest: boolean; readonly menu: ReadonlyArray<QuestMenuEntry> } => {
  const { mission, thread, threads } = detail;
  const isOwnQuest = thread.parentId === null && mission.ritual === null && mission.state !== "Archived";
  const isErrand = hasErrandActions(detail);
  const menu: QuestMenuEntry[] = [];
  // A Ritual is renamed in its panel, which names it; an errand keeps the title it was opened with.
  if (thread.parentId === null && mission.ritual === null) menu.push({ id: "rename", label: "Rename quest" });
  if (isOwnQuest && !isBusy) menu.push({ id: "endQuest", label: mission.isEmpty ? "Delete quest" : "Archive quest" });
  if (isErrand) {
    const isEmpty = threads.find((each) => each.id === thread.id)?.isEmpty === true;
    menu.push({ id: "endErrand", label: isEmpty ? "Delete errand" : "Archive errand" });
  }
  if (canStartQuest) menu.push({ id: "newQuest", label: "New quest" });
  if (canStartErrand) menu.push({ id: "newErrand", label: "New errand" });
  const answers = sendAnswersSwitchOf(mission);
  if (isOwnQuest && answers.isVisible) menu.push({ id: "answers", isChecked: answers.isOn, label: answers.label });
  const state = isOwnQuest ? mission.state : thread.state;
  return { isDone: isOwnQuest || isErrand ? state === "Fulfilled" : null, isOwnQuest, menu };
};
