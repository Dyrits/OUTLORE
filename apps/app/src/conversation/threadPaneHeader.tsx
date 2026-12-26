import type { MissionDetail, MissionId, ThreadId } from "@outlore/contracts";
import { type ReactNode, useContext, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { QuestTabButtonContext } from "../foundation/shellContext";
import { useStyles } from "../foundation/styles";
import type { useEnding } from "../foundation/useEnding";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { RunNowButton } from "../rituals/ritualCard";
import { useStartAndOpenQuest } from "../shell/useStartAndOpenQuest";
import { StateBadge, StateIndicator } from "../ui/controls";
import { HeaderSeparator, QuestPanelButton } from "../ui/questHeaderButtons";
import { MobileHeader } from "./mobileHeader";
import { questActionsOf } from "./questActionRules";
import { QuestActions } from "./questActions";
import { QuestHeading } from "./questHeading";
import { isTightHeader, shownStateOf } from "./questHeadingRules";
import { ThreadTitle } from "./threadTitle";

function RitualRunAction({
  client,
  missionId,
  onError,
}: {
  client: ServiceClient;
  missionId: MissionId;
  onError: (message: string | null) => void;
}) {
  const styles = useStyles();
  const { data: ritual, error } = useServiceQuery(client, { _tag: "ReadRitual", missionId });
  if (error !== null) return <Text style={styles.error}>{error}</Text>;
  if (ritual === null) return null;
  return (
    <RunNowButton
      client={client}
      isBlocked={ritual.isOutpostArchived}
      isInHeader
      isUnderway={ritual.lastRunState === "Underway"}
      onError={onError}
      ritualId={ritual.id}
    />
  );
}

/** Mobile and desktop header bar for a thread pane, with quest, errand, and Ritual actions. */
export function ThreadPaneHeader({
  act,
  canOpenDetails,
  chrome,
  client,
  detail,
  ending,
  isInPane,
  leading,
  onBack,
  onNewErrand,
  onOpenDetails,
  onOpenMission,
  onResume,
  onRitualRunError,
  onSelect,
  onShowParent,
  canTakeTurns,
}: {
  act: (promise: Promise<unknown>) => Promise<void>;
  canOpenDetails: boolean;
  chrome?: ReactNode;
  client: ServiceClient;
  detail: MissionDetail;
  ending: ReturnType<typeof useEnding>;
  isInPane: boolean;
  /** Drawn at the head of the title, before it: a column's back arrow to its list. */
  leading?: ReactNode;
  onBack?: () => void;
  onNewErrand?: () => void;
  onOpenDetails: () => void;
  onOpenMission: (missionId: MissionId) => void;
  onResume: () => void;
  onRitualRunError: (message: string | null) => void;
  onSelect: (threadId: ThreadId) => void;
  /** Shows the parent's tab from the title: a quest's Quests tab, an errand's Errands tab. */
  onShowParent?: () => void;
  canTakeTurns: boolean;
}) {
  const styles = useStyles();
  const { thread } = detail;
  const { canResume } = thread.actions;
  const ritualRunAction = canTakeTurns ? null : (
    <RitualRunAction client={client} missionId={detail.mission.id} onError={onRitualRunError} />
  );
  const { startAndOpen } = useStartAndOpenQuest(client);
  const startQuest = () => {
    const { realmId, workspaceId } = detail.mission;
    void act(startAndOpen(workspaceId, { open: onOpenMission, realmId }));
  };
  const [width, setWidth] = useState<number | null>(null);
  const isTight = isTightHeader(width);
  const ShownState = isTight ? StateIndicator : StateBadge;
  const windowQuestTab = useContext(QuestTabButtonContext);
  const questTab = isInPane ? null : windowQuestTab;
  const actionProps = {
    act,
    client,
    detail,
    ending,
    onNewErrand,
    onSelect,
  };
  const canStartSibling = thread.parentId === null && canTakeTurns;
  const offered = questActionsOf(detail, {
    canStartErrand: onNewErrand !== undefined,
    canStartQuest: isInPane && canStartSibling,
    isBusy: ending.isBusy,
  });
  // The separator divides the thread's actions from the column's; with none of the former it would stand alone.
  const hasActions =
    ritualRunAction !== null || questTab !== null || offered.isDone !== null || offered.menu.length > 0;
  return (
    <>
      {onBack !== undefined && (
        <MobileHeader
          actions={
            ritualRunAction ?? <QuestActions {...actionProps} onNewQuest={canStartSibling ? startQuest : undefined} />
          }
          onBack={onBack}
          title={
            <>
              {leading}
              <QuestHeading detail={detail}>
                <ThreadTitle
                  client={client}
                  detail={detail}
                  isBare
                  onOpenMission={onOpenMission}
                  onSelect={onSelect}
                  {...(onShowParent === undefined ? {} : { onShowParent })}
                />
              </QuestHeading>
            </>
          }
        />
      )}
      {(onBack === undefined || canResume || canOpenDetails) && (
        <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.header}>
          {onBack === undefined && (
            <>
              <View style={local.titleRow}>
                {leading}
                <View style={local.titleWrap}>
                  <ThreadTitle
                    client={client}
                    detail={detail}
                    // A quest's state is named beside its title; an errand and a Ritual keep the drawing that says which.
                    isBare={thread.parentId === null && detail.mission.ritual === null}
                    onOpenMission={onOpenMission}
                    onSelect={onSelect}
                    {...(onShowParent === undefined ? {} : { onShowParent })}
                  />
                </View>
                <ShownState state={shownStateOf(detail)} />
              </View>
              {canResume && (
                <Pressable onPress={onResume}>
                  <Text style={styles.link}>Resume</Text>
                </Pressable>
              )}
              {ritualRunAction}
              <QuestActions
                {...actionProps}
                isTight={isTight}
                isWide
                onNewQuest={isInPane && canStartSibling ? startQuest : undefined}
              />
              {questTab !== null && <QuestPanelButton isOpen={questTab.isOpen} onPress={questTab.onPress} />}
              {chrome != null && hasActions && <HeaderSeparator />}
              {chrome}
            </>
          )}
          {onBack !== undefined && canResume && (
            <Pressable onPress={onResume}>
              <Text style={styles.link}>Resume</Text>
            </Pressable>
          )}
          {canOpenDetails && (
            <Pressable onPress={onOpenDetails}>
              <Text style={styles.link}>{canTakeTurns ? "Quest panel" : "Ritual panel"}</Text>
            </Pressable>
          )}
        </View>
      )}
    </>
  );
}

const local = StyleSheet.create({
  titleRow: { alignItems: "center", flex: 1, flexDirection: "row", gap: 8, minWidth: 0, overflow: "hidden" },
  titleWrap: { flexShrink: 1, minWidth: 0 },
});
