import type { MissionDetail, ThreadId } from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
import type { useEnding } from "../foundation/useEnding";
import { ActionMenu } from "../ui/actionMenu";
import { DoneButton } from "../ui/questHeaderButtons";
import { archiveErrandOf, toggleDoneOf } from "./errandHeaderActions";
import { mobileIconTarget } from "./mobileHeader";
import { type QuestMenuEntry, questActionsOf } from "./questActionRules";
import { sendAnswersSwitchOf } from "./questAnswerRules";

/**
 * The actions of a narrow window's heading: Mark as done, and a menu with everything else the thread offers, so the
 * title keeps the room. A quest and an errand each get their own words; a thread with nothing to offer shows nothing.
 */
export function PhoneQuestActions({
  act,
  client,
  detail,
  ending,
  onNewErrand,
  onNewQuest,
  onSelect,
}: {
  act: (promise: Promise<unknown>) => Promise<void>;
  client: ServiceClient;
  detail: MissionDetail;
  ending: ReturnType<typeof useEnding>;
  onNewErrand?: (() => void) | undefined;
  /** Given where the thread can start a sibling quest. */
  onNewQuest?: (() => void) | undefined;
  onSelect: (threadId: ThreadId) => void;
}) {
  const { mission, thread, threads } = detail;
  const { isDone, isOwnQuest, menu } = questActionsOf(detail, {
    canStartErrand: onNewErrand !== undefined,
    canStartQuest: onNewQuest !== undefined,
    isBusy: ending.isBusy,
  });
  const run: Record<QuestMenuEntry["id"], () => void> = {
    answers: () => {
      const isOn = !sendAnswersSwitchOf(mission).isOn;
      void act(client.request({ _tag: "SetQuestAnswers", isOn, missionId: mission.id }));
    },
    endErrand: () => {
      const isEmpty = threads.find((each) => each.id === thread.id)?.isEmpty === true;
      // A deleted errand leaves its screen for the conversation it hung from.
      const leave = () => thread.parentId !== null && onSelect(thread.parentId);
      void act(archiveErrandOf(client, thread.id, isEmpty, leave));
    },
    endQuest: () => ending.start("Archived"),
    newErrand: () => onNewErrand?.(),
    newQuest: () => onNewQuest?.(),
  };
  const markDone = () => {
    if (!isOwnQuest) return void act(toggleDoneOf(client, thread.id, thread.state));
    if (isDone) return void ending.run(() => client.request({ _tag: "ReopenMission", missionId: mission.id }));
    ending.start("Fulfilled");
  };
  return (
    <>
      {isDone !== null && (
        <DoneButton
          isDisabled={isOwnQuest && (ending.isBusy || ending.pending !== null)}
          isDone={isDone}
          onPress={markDone}
          style={mobileIconTarget}
        />
      )}
      {menu.length > 0 && (
        <ActionMenu
          accessibilityLabel={thread.parentId === null ? "Quest options" : "Errand options"}
          actions={menu.map(({ id, isChecked, label }) => ({
            label,
            onPress: run[id],
            ...(isChecked === undefined ? {} : { isChecked }),
          }))}
          buttonStyle={mobileIconTarget}
          width={260}
        />
      )}
    </>
  );
}
