import type { MissionDetail, MissionId } from "@outlore/contracts";
import type { ReactNode } from "react";
import type { ServiceClient } from "../foundation/client";
import { NewQuestChoices, NewQuestHeading, NewQuestRoom } from "./newQuestIntro";
import { currentStackOf, isUnstartedQuestOf, newQuestPlaceholder } from "./newQuestRules";
import type { useThreadConversation } from "./useThreadConversation";

/** What a new quest's screen puts in its pane: in the conversation's place, under the message box, and in the box. */
type NewQuestSlots = { readonly below?: ReactNode; readonly feed: ReactNode; readonly placeholder: string };

/**
 * The new quest's screen for a pane, or null once the pane shows its conversation. A window with a sidebar centers
 * the message box between the question and the choices; a narrow one keeps it at the foot, under both.
 */
export const newQuestSlotsOf = ({
  canTakeTurns,
  client,
  conversation,
  detail,
  hasSidebar,
  onOpenMission,
}: {
  canTakeTurns: boolean;
  client: ServiceClient;
  conversation: ReturnType<typeof useThreadConversation>;
  detail: MissionDetail;
  hasSidebar: boolean;
  onOpenMission: (missionId: MissionId) => void;
}): NewQuestSlots | null => {
  const { thread } = detail;
  const isUnstarted = isUnstartedQuestOf({
    canTakeTurns,
    entries: conversation.entries,
    isRitual: detail.mission.ritual !== null,
    isTerminalOpen: conversation.terminal.panel !== null,
    messageCount: detail.messages.length,
    parentId: thread.parentId,
  });
  if (!isUnstarted) return null;
  const choices = (
    <NewQuestChoices
      client={client}
      current={currentStackOf(thread, conversation.presetChoice?.backups ?? null)}
      mission={detail.mission}
      onChoose={({ name, tier: { backups, ...runner } }) =>
        conversation.presetChoice?.onPreset({ backups, name, runner })
      }
      onOpenMission={onOpenMission}
    />
  );
  return {
    ...(hasSidebar ? { below: <NewQuestRoom>{choices}</NewQuestRoom> } : {}),
    feed: (
      <NewQuestRoom place={hasSidebar ? "aboveTheBox" : "alone"}>
        <NewQuestHeading client={client} mission={detail.mission} />
        {!hasSidebar && choices}
      </NewQuestRoom>
    ),
    placeholder: newQuestPlaceholder,
  };
};
