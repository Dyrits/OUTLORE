import type { MissionId, ThreadId, ThreadSummary } from "@outlore/contracts";
import { memo, type ReactNode, useContext, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import type { QuestPage } from "../foundation/pageNavigation";
import { useStyles } from "../foundation/styles";
import { useOwnerAction } from "../foundation/useOwnerAction";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { RitualCompanions } from "../rituals/ritualCompanions";
import { HeaderScope } from "../shell/headerScope";
import { ChronicleTargetContext, matchesThread } from "./chronicleTarget";
import { ErrandEndingButtons } from "./errandHeaderActions";
import { childErrandsOf } from "./errandRoster";
import { PaneTabs, paneGutter } from "./paneTabs";
import { useQuestPages } from "./questPages";
import { questPanelOf } from "./questPanelOf";
import { initialQuestTabOf, notifyTabChanged, type PaneTabName, type QuestTabMemory } from "./questTabMemory";
import { NewReplyCard, ReplyLine } from "./replyLine";
import { ThreadPane } from "./threadPane";

/**
 * One thread's conversation in a pane (CHG-0561): it reads its own thread, so panes side by side each stay current,
 * and each owns its tabs and the pages opened from Quest details.
 */
export const PaneThread = memo(function PaneThread({
  chrome,
  client,
  isErrandsTabShown = true,
  leading,
  listRequest,
  missionId,
  onBack,
  onOpenMission,
  onNewErrand,
  onOpenThread,
  onShowParent,
  onStartErrand,
  tabMemory,
  threadId,
}: {
  /** The fold and close buttons of the pane's header. */
  chrome: ReactNode;
  client: ServiceClient;
  /** Whether the quest's Errands tab shows; a column that lists the errands itself leaves it out. */
  isErrandsTabShown?: boolean;
  /** Drawn at the head of the header's title, before it: the column's back arrow to its list. */
  leading?: ReactNode;
  /** Each new request from the sidebar or a notch opens the quest's Errands tab. */
  listRequest?: object | undefined;
  missionId: MissionId;
  onBack?: (() => void) | undefined;
  onOpenMission: (missionId: MissionId) => void;
  /** Shows the parent's tab from the title: the outpost's Quests tab for a quest, the quest's Errands tab for an errand. */
  onShowParent?: (() => void) | undefined;
  /** Starts an errand of the quest from the header's menu; none on the quest's own pane. */
  onNewErrand?: (() => void) | undefined;
  /** Opens another thread of the quest: a reply line here opens its errand in the pane beside this one. */
  onOpenThread: (threadId: ThreadId) => void;
  onStartErrand?: (() => void) | undefined;
  /** Given to a quest's pane: the tab it opens on is the one the last quest showed, and it keeps the memory current. */
  tabMemory?: QuestTabMemory | undefined;
  threadId: ThreadId;
}) {
  const styles = useStyles();
  const { data, error } = useServiceQuery(client, { _tag: "ReadMission", missionId, threadId });
  // A query for a newly opened thread answers after the previous one; draw only what matches.
  const detail = data !== null && data.thread.id === threadId ? data : null;
  const [tab, setTab] = useState<PaneTabName>(() => {
    const openedOn = initialQuestTabOf({
      hasListRequest: listRequest !== undefined,
      remembered: tabMemory?.current ?? null,
    });
    // A column that leaves the Errands tab out cannot open on it.
    return !isErrandsTabShown && openedOn === "Errands" ? "Missives" : openedOn;
  });
  useEffect(() => {
    if (tabMemory === undefined || tabMemory.current === tab) return;
    tabMemory.current = tab;
    notifyTabChanged();
  }, [tab, tabMemory]);
  useEffect(() => {
    if (listRequest !== undefined && isErrandsTabShown) setTab("Errands");
  }, [listRequest, isErrandsTabShown]);
  const target = useContext(ChronicleTargetContext);
  useEffect(() => {
    if (target !== null && matchesThread(target, threadId, detail?.thread.parentId === null)) setTab("Missives");
  }, [target, threadId, detail?.thread.parentId]);
  const isQuest = detail?.thread.parentId === null;
  // The details tab is named for what the pane holds: the quest's own thread, or one of its errands.
  const detailsName = isQuest ? (detail?.mission.ritual === null ? "Quest" : "Ritual") : "Errand";
  const isRitual = detailsName === "Ritual";
  const isDetails = tab === "Quest" || tab === "Ritual" || tab === "Errand";
  const [page, setPage] = useState<QuestPage>(null);
  const pages = useQuestPages(client, missionId, data?.mission.title ?? "", { onPage: setPage, page });

  return (
    <View style={local.pane}>
      {error !== null && <Text style={styles.error}>{error}</Text>}
      {pages.screen}
      <View style={pages.screen === null ? local.page : local.hidden}>
        {/* A page over the thread, such as its lore, keeps the narrow window's top bar to itself. */}
        <HeaderScope isActive={pages.screen === null}>
          {detail && (
            <ThreadPane
              alternateBody={
                isQuest && tab === "Errands" ? (
                  <ScrollView contentContainerStyle={local.list} style={local.page}>
                    {/* A Ritual's runs are its only errands (CHG-0616): none is opened by hand, on a quest it still is. */}
                    {detail.mission.ritual === null && onStartErrand !== undefined && (
                      <NewReplyCard
                        isDisabled={!detail.thread.actions.canOpenBeneath}
                        label="New errand"
                        onPress={onStartErrand}
                      />
                    )}
                    {childErrandsOf(detail.threads, threadId).map((thread) => (
                      <ListedErrand client={client} key={thread.id} onOpen={onOpenThread} thread={thread} />
                    ))}
                  </ScrollView>
                ) : isRitual && tab === "Companions" ? (
                  <RitualCompanions client={client} missionId={missionId} />
                ) : isDetails ? (
                  questPanelOf({ client, detail, onOpenMission, onSelectThread: onOpenThread, pages })
                ) : null
              }
              canOpenDetails={false}
              chrome={chrome}
              client={client}
              {...(!isRitual
                ? {
                    companions: {
                      isSelected: tab === "Companions",
                      onOpen: () => setTab(tab === "Companions" ? "Missives" : "Companions"),
                    },
                  }
                : {})}
              detail={detail}
              isCompact={true}
              isInPane
              key={detail.thread.id}
              leading={leading}
              {...(onBack === undefined ? {} : { onBack })}
              onNewErrand={onNewErrand}
              onOpenBudget={() => pages.openBudget(detail.budgetStop?.scope ?? "Mission")}
              onOpenDetails={() => {}}
              onOpenMission={onOpenMission}
              onSelect={onOpenThread}
              {...(onShowParent === undefined ? {} : { onShowParent })}
              tabs={
                <PaneTabs
                  counts={{ Errands: childErrandsOf(detail.threads, threadId).length || undefined }}
                  isTouch={onBack !== undefined}
                  names={
                    isQuest
                      ? isErrandsTabShown
                        ? ["Missives", detailsName, "Errands", "Companions"]
                        : ["Missives", detailsName, "Companions"]
                      : ["Missives", "Errand", "Companions"]
                  }
                  onSelect={setTab}
                  selected={isDetails ? detailsName : tab}
                />
              }
            />
          )}
        </HeaderScope>
      </View>
    </View>
  );
});

/** One errand of the list: its reply line, with the buttons that end it and what was refused. */
export function ListedErrand({
  client,
  onOpen,
  thread,
}: {
  client: ServiceClient;
  onOpen: (threadId: ThreadId) => void;
  thread: ThreadSummary;
}) {
  const styles = useStyles();
  const { error, isPending, run } = useOwnerAction();
  return (
    <View>
      <ReplyLine
        actions={
          <ErrandEndingButtons
            act={run}
            client={client}
            isDisabled={isPending}
            isEmpty={thread.isEmpty === true}
            state={thread.state}
            threadId={thread.id}
            title={thread.title}
          />
        }
        onOpen={onOpen}
        thread={thread}
      />
      {error !== null && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  hidden: { display: "none" },
  list: { gap: 8 },
  page: { flex: 1 },
  // The same padding as the channel pane, so the header and tabs of neighboring panes line up.
  pane: { flex: 1, gap: 8, paddingBottom: 14, paddingHorizontal: paneGutter, paddingTop: 12 },
});
