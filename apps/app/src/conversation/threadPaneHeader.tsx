import type { MissionDetail, MissionId, ThreadId } from "@outlore/contracts";
import { type ReactNode, useContext } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { QuestTabButtonContext } from "../foundation/shellContext";
import { useStyles } from "../foundation/styles";
import type { useEnding } from "../foundation/useEnding";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { RunNowButton } from "../rituals/ritualCard";
import { useStartAndOpenQuest } from "../shell/useStartAndOpenQuest";
import { ArchiveButton } from "../ui/archiveButton";
import {
  DoneButton,
  HeaderSeparator,
  NewErrandButton,
  NewQuestButton,
  QuestPanelButton,
} from "../ui/questHeaderButtons";
import { ErrandHeaderActions, hasErrandActions } from "./errandHeaderActions";
import { headerIconTarget, MobileHeader } from "./mobileHeader";
import { QuestAnswersMenuButton } from "./threadActions";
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
  onRitualRunError: (message: string | null) => void;
  onSelect: (threadId: ThreadId) => void;
  /** Shows the parent's tab from the title: a quest's Quests tab, an errand's Errands tab. */
  onShowParent?: () => void;
  canTakeTurns: boolean;
}) {
  const styles = useStyles();
  const { thread } = detail;
  const { canResume } = thread.actions;
  // On a phone the actions are drawn in the top bar, where several share the row.
  const phoneStyle = onBack === undefined ? null : headerIconTarget;
  const ritualRunAction = canTakeTurns ? null : (
    <RitualRunAction client={client} missionId={detail.mission.id} onError={onRitualRunError} />
  );
  // Only a quest's own thread archives it, and not a Ritual or one already archived.
  const isOwnQuest = thread.parentId === null && detail.mission.ritual === null && detail.mission.state !== "Archived";
  const archiveAction = isOwnQuest && (
    <ArchiveButton
      isDelete={detail.mission.isEmpty}
      isDisabled={ending.isBusy}
      label={detail.mission.isEmpty ? "Delete quest" : "Archive quest"}
      onPress={() => ending.start("Archived")}
      style={phoneStyle}
    />
  );
  // Mark as done is a checkbox: pressing it again takes the mark back (ReopenMission, as the Archive's Reopen does).
  const isDone = detail.mission.state === "Fulfilled";
  const markDone = isOwnQuest
    ? () =>
        isDone
          ? ending.run(() => client.request({ _tag: "ReopenMission", missionId: detail.mission.id }))
          : ending.start("Fulfilled")
    : null;
  const errandActions = (
    <ErrandHeaderActions act={act} client={client} detail={detail} onSelect={onSelect} style={phoneStyle} />
  );
  const doneAction = markDone !== null && (
    <DoneButton
      isDisabled={ending.isBusy || ending.pending !== null}
      isDone={isDone}
      onPress={markDone}
      style={phoneStyle}
    />
  );
  const { startAndOpen } = useStartAndOpenQuest(client);
  const startQuest = () => {
    const { realmId, workspaceId } = detail.mission;
    void act(startAndOpen(workspaceId, { open: onOpenMission, realmId }));
  };
  const hasActions = isOwnQuest || hasErrandActions(detail);
  const windowQuestTab = useContext(QuestTabButtonContext);
  const questTab = isInPane ? null : windowQuestTab;
  // A separator after the last action only divides it from something that follows.
  const hasAfterActions = questTab !== null || chrome != null;
  return (
    <>
      {onBack !== undefined && (
        <MobileHeader
          actions={
            ritualRunAction ?? (
              <>
                {isOwnQuest ? (
                  <>
                    {doneAction}
                    {archiveAction}
                    <QuestAnswersMenuButton client={client} mission={detail.mission} />
                  </>
                ) : (
                  errandActions
                )}
                {thread.parentId === null && canTakeTurns && <NewQuestButton onPress={startQuest} style={phoneStyle} />}
                {onNewErrand !== undefined && <NewErrandButton onPress={onNewErrand} style={phoneStyle} />}
              </>
            )
          }
          onBack={onBack}
          title={
            <>
              {leading}
              <ThreadTitle
                client={client}
                detail={detail}
                onOpenMission={onOpenMission}
                onSelect={onSelect}
                {...(onShowParent === undefined ? {} : { onShowParent })}
              />
            </>
          }
        />
      )}
      {(onBack === undefined || canResume || canOpenDetails) && (
        <View style={styles.header}>
          {onBack === undefined && (
            <>
              <View style={local.titleRow}>
                {leading}
                <View style={local.titleWrap}>
                  <ThreadTitle
                    client={client}
                    detail={detail}
                    onOpenMission={onOpenMission}
                    onSelect={onSelect}
                    {...(onShowParent === undefined ? {} : { onShowParent })}
                  />
                </View>
              </View>
              {canResume && (
                <Pressable onPress={() => act(client.request({ _tag: "ResumeThread", threadId: thread.id }))}>
                  <Text style={styles.link}>Resume</Text>
                </Pressable>
              )}
              {doneAction}
              {archiveAction}
              {isOwnQuest && <QuestAnswersMenuButton client={client} mission={detail.mission} />}
              {errandActions}
              {ritualRunAction}
              {ritualRunAction !== null && chrome != null && <HeaderSeparator />}
              {isInPane && thread.parentId === null && canTakeTurns && (
                <>
                  <HeaderSeparator />
                  <NewQuestButton onPress={startQuest} />
                  {hasAfterActions && <HeaderSeparator />}
                </>
              )}
              {onNewErrand !== undefined && (
                <>
                  <HeaderSeparator />
                  <NewErrandButton onPress={onNewErrand} />
                  {hasAfterActions && <HeaderSeparator />}
                </>
              )}
              {onNewErrand === undefined &&
                !(isInPane && thread.parentId === null) &&
                hasActions &&
                (questTab !== null || chrome != null) && <HeaderSeparator />}
              {questTab !== null && <QuestPanelButton isOpen={questTab.isOpen} onPress={questTab.onPress} />}
              {questTab !== null && chrome != null && <HeaderSeparator />}
              {chrome}
            </>
          )}
          {onBack !== undefined && canResume && (
            <Pressable onPress={() => act(client.request({ _tag: "ResumeThread", threadId: thread.id }))}>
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
  titleRow: { alignItems: "center", flex: 1, flexDirection: "row", gap: 8, minWidth: 0 },
  titleWrap: { flex: 1, minWidth: 0 },
});
