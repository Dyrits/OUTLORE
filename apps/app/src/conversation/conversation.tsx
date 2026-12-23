import type { MissionId, ThreadId } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useHasSidebar, useHasTopBar, useQuestPanel } from "../foundation/shellContext";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { narrowBelow } from "../foundation/windowWidths";
import { MobileHeader } from "./mobileHeader";
import { PaneThread } from "./paneThread";
import { useQuestPages } from "./questPages";
import { questPanelOf } from "./questPanelOf";
import { ThreadPane } from "./threadPane";
import { ThreadTree } from "./threadTree";
import { useShownThreadsRead } from "./useShownThreadsRead";

const ritualErrandsRequest = {};

/** Normalizes a quest's own top thread to null so navigation treats it as the quest rather than an errand. */
export const selectedThreadOf = (threadId: ThreadId | null, topThreadId: ThreadId | null): ThreadId | null =>
  threadId !== null && threadId === topThreadId ? null : threadId;

/** A mission: its thread tree on the side, the selected thread's conversation beside it. */
export function Conversation({
  client,
  shouldShowErrandsInitially = false,
  missionId,
  onBack,
  onNewErrand,
  onOpenMission,
  onSelectThread,
  onSetDetails,
  selectedThreadId,
}: {
  client: ServiceClient;
  shouldShowErrandsInitially?: boolean;
  missionId: MissionId;
  /** Shows another thread of this quest; the window keeps which one, so the sidebar can show it too. */
  onSelectThread: (threadId: ThreadId | null) => void;
  /** The thread shown, or null for the quest's top thread. */
  selectedThreadId: ThreadId | null;
  /** Opens or closes the quest's side panel. */
  onSetDetails: (isOpen: boolean) => void;
  /** Goes to the quest's parent view: its outpost's quests, or the Borderlands; null while the quest has not loaded. */
  onBack: (quest: { workspaceId: string | null; workspaceName: string | null } | null) => void;
  /** Starts an errand of the quest, from the header's icon on a narrow window; none where the window has panes. */
  onNewErrand?: (() => void) | undefined;
  /** Opens another mission, such as where an off-topic request went. */
  onOpenMission: (missionId: MissionId) => void;
}) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const isCompact = width < narrowBelow;
  // On a narrow window the errands list is folded to one line until it is wanted, so the conversation keeps the room.
  const [isTreeOpen, setIsTreeOpen] = useState(shouldShowErrandsInitially);
  const { data: settings } = useServiceQuery(client, { _tag: "ReadSettings" });
  const selectedId = selectedThreadId;
  const hasTopBar = useHasTopBar();
  const hasSidebar = useHasSidebar();
  const next = useServiceQuery(client, { _tag: "ReadMission", missionId, threadId: selectedId });
  // A newly selected thread answers a moment later. Until then the thread before stays on screen, still read, so that
  // nothing blanks and what is shown is current: the conversation, the errands and the quest's side panel.
  const [keptId, setKeptId] = useState(selectedId);
  const kept = useServiceQuery(client, { _tag: "ReadMission", missionId, threadId: keptId });
  const isPending = next.data === null && next.error === null;
  if (!isPending && keptId !== selectedId) setKeptId(selectedId);
  const shown = isPending ? kept.data : next.data;
  const { error } = next;
  const goBack = () => onBack(shown?.mission ?? null);
  const pages = useQuestPages(client, missionId, shown?.mission.title ?? "");
  // The quest's side panel is shown by the window's frame, beside the top bar's icon, not by this screen.
  const setSelectedId = (threadId: ThreadId | null) =>
    onSelectThread(selectedThreadOf(threadId, shown?.mission.topThreadId ?? null));
  // The conversation on show is read (CHG-0569): its replies, results and requests are no longer unread.
  const shownId = shown?.thread.id ?? null;
  useShownThreadsRead(client, shownId === null ? [] : [shownId], true);
  const hasSideQuests = shown?.threads.some((thread) => thread.parentId !== null) ?? false;
  useQuestPanel(shown && questPanelOf({ client, detail: shown, onOpenMission, onSelectThread: setSelectedId, pages }));
  if (!hasSidebar && shown?.thread.parentId === null && shown.mission.ritual !== null)
    return (
      <PaneThread
        chrome={null}
        client={client}
        listRequest={shouldShowErrandsInitially ? ritualErrandsRequest : void 0}
        missionId={missionId}
        onBack={goBack}
        onOpenMission={onOpenMission}
        onOpenThread={setSelectedId}
        threadId={shown.thread.id}
      />
    );
  if (pages.screen !== null) return pages.screen;
  return (
    <View style={[styles.questLayout, isCompact && styles.questLayoutCompact]}>
      {hasSideQuests && !hasSidebar && (
        // With the sidebar showing, it is the quest's one tree; this one serves the narrow window, which has none.
        <View style={[styles.questSide, isCompact && styles.questSideCompact]}>
          <View style={styles.questSideBar}>
            {isCompact && (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isTreeOpen }}
                onPress={() => setIsTreeOpen(!isTreeOpen)}
              >
                <Text style={styles.link}>Errands {isTreeOpen ? "▴" : "▾"}</Text>
              </Pressable>
            )}
          </View>
          {shown && (!isCompact || isTreeOpen) && (
            <ThreadTree
              onSelect={(threadId) => {
                setIsTreeOpen(false);
                setSelectedId(threadId);
              }}
              selectedId={shown.thread.id}
              shouldShowAgentThreads={settings?.shouldShowAgentThreads ?? true}
              threads={shown.threads}
            />
          )}
        </View>
      )}
      <View style={[styles.questMain, isCompact && styles.questMainCompact]}>
        {!hasSidebar && shown === null && <MobileHeader actions={null} onBack={goBack} title={null} />}
        {error !== null && <Text style={styles.error}>{error}</Text>}
        {shown && (
          <ThreadPane
            canOpenDetails={!hasTopBar}
            client={client}
            detail={shown}
            isCompact={isCompact}
            key={shown.thread.id}
            {...(hasSidebar ? {} : { onBack: goBack })}
            onOpenBudget={() => pages.openBudget(shown.budgetStop?.scope ?? "Mission")}
            // A Ritual's runs are its only errands (CHG-0616), and archived quests take no new errands.
            {...(onNewErrand === undefined || shown.mission.ritual !== null || shown.mission.state === "Archived"
              ? {}
              : { onNewErrand })}
            onOpenDetails={() => onSetDetails(true)}
            onOpenMission={onOpenMission}
            onSelect={setSelectedId}
          />
        )}
      </View>
    </View>
  );
}
