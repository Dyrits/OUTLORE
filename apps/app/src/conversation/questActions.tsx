import type { MissionDetail, ThreadId } from "@outlore/contracts";
import { useState } from "react";
import { Text } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import type { useEnding } from "../foundation/useEnding";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { RenameQuestDialog } from "../quests/renameQuestDialog";
import { ActionMenu } from "../ui/actionMenu";
import { BottomSheet } from "../ui/bottomSheet";
import { DoneButton } from "../ui/doneButton";
import { archiveErrandOf, toggleDoneOf } from "./errandHeaderActions";
import { mobileIconTarget } from "./mobileHeader";
import { type QuestMenuEntry, questActionsOf } from "./questActionRules";
import { sendAnswersSwitchOf } from "./questAnswerRules";

/**
 * The actions of a thread's heading: Mark as done, and a menu with everything else the thread offers, so the title
 * keeps the room. A wide window's Done carries its word unless its column is tight; a narrow window's targets are a
 * finger's size. A quest and an
 * errand each get their own words; a thread with nothing to offer shows nothing. The answers switch reports its own
 * failure in a sheet: the menu is closed by then, and a setting left on would go on posting the quest's replies to its
 * Outpost.
 */
export function QuestActions({
  act,
  client,
  detail,
  ending,
  onNewErrand,
  onNewQuest,
  onSelect,
  isWide = false,
  isTight = false,
}: {
  isWide?: boolean;
  /** A wide window's narrow column: Done is its checkbox alone. */
  isTight?: boolean;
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
  const styles = useStyles();
  const answers = useOwnerAction();
  const [isRenaming, setIsRenaming] = useState(false);
  const { isDone, isOwnQuest, menu } = questActionsOf(detail, {
    canStartErrand: onNewErrand !== undefined,
    canStartQuest: onNewQuest !== undefined,
    isBusy: ending.isBusy,
  });
  const run: Record<QuestMenuEntry["id"], () => void> = {
    answers: () => {
      const isOn = !sendAnswersSwitchOf(mission).isOn;
      void answers.run(() => client.request({ _tag: "SetQuestAnswers", isOn, missionId: mission.id }));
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
    rename: () => setIsRenaming(true),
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
          hasWords={isWide && !isTight}
          isDisabled={isOwnQuest && (ending.isBusy || ending.pending !== null)}
          isDone={isDone}
          onPress={markDone}
          style={isWide ? (isTight ? tightTarget : undefined) : mobileIconTarget}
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
          {...(isWide ? {} : { buttonStyle: mobileIconTarget })}
          width={260}
        />
      )}
      {isRenaming && (
        <RenameQuestDialog
          client={client}
          missionId={mission.id}
          onClose={() => setIsRenaming(false)}
          title={mission.title}
        />
      )}
      {answers.error !== null && (
        <BottomSheet onClose={answers.clearError} title="Send answers to the Outpost">
          <Text accessibilityRole="alert" style={styles.error}>
            {answers.error}
          </Text>
        </BottomSheet>
      )}
    </>
  );
}

const tightTarget = { alignItems: "center", height: 28, justifyContent: "center", width: 28 } as const;
