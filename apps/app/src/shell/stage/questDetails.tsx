import type { MissionId, ThreadId, ThreadSummary } from "@outlore/contracts";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { errandsBeneathOf } from "../../conversation/errandRoster";
import { ListedErrand } from "../../conversation/paneThread";
import { useQuestPages } from "../../conversation/questPages";
import { questPanelOf } from "../../conversation/questPanelOf";
import type { ServiceClient } from "../../foundation/client";
import type { QuestPage } from "../../foundation/pageNavigation";
import { useStyles } from "../../foundation/styles";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { usePanelStyles } from "../../quests/panelStyles";
import { RitualCompanions } from "../../rituals/ritualCompanions";
import { BackButton } from "./backButton";
import { useFocusKeptOnChange } from "./sideFocus";
import { stageFrameIdOf } from "./stageSlot";

/**
 * The panel's Details of the open quest, or of its open errand: the errands beneath the thread, then what the quest panel
 * says of it, with the pages that opens. A Ritual's Companions, which no composer of its own offers, open from here.
 */
export function QuestDetails({
  client,
  missionId,
  onOpenMission,
  onOpenThread,
  threadId,
}: {
  readonly client: ServiceClient;
  readonly missionId: MissionId;
  readonly onOpenMission: (id: MissionId) => void;
  /** Opens a thread of the quest, which shows in the Quests tab. */
  readonly onOpenThread: (threadId: ThreadId) => void;
  readonly threadId: ThreadId;
}) {
  const styles = useStyles();
  const panel = usePanelStyles();
  const { data, error } = useServiceQuery(client, { _tag: "ReadMission", missionId, threadId });
  const detail = data !== null && data.thread.id === threadId ? data : null;
  const [page, setPage] = useState<QuestPage>(null);
  const [isCompanionsOpen, setCompanionsOpen] = useState(false);
  // A page such as the lore replaces the row that was pressed, and its way back goes with it: the focus stays in the panel.
  const shown = page === null ? (isCompanionsOpen ? "companions" : "details") : `page:${page.kind}`;
  useFocusKeptOnChange(shown, stageFrameIdOf("panel"));
  const pages = useQuestPages(client, missionId, data?.mission.title ?? "", { onPage: setPage, page });
  if (pages.screen !== null) return <>{pages.screen}</>;
  if (detail === null)
    return (
      <View style={local.waiting}>
        <Text style={error === null ? styles.muted : styles.error}>{error ?? "Opening the details…"}</Text>
      </View>
    );
  const isRitual = detail.mission.ritual !== null && detail.thread.parentId === null;
  if (isRitual && isCompanionsOpen)
    return (
      <View style={local.page}>
        <View style={local.head}>
          <BackButton label="Back to the details" onPress={() => setCompanionsOpen(false)} />
          <Text accessibilityRole="header" style={styles.paneTitle}>
            Companions
          </Text>
        </View>
        <RitualCompanions client={client} missionId={missionId} />
      </View>
    );
  const errands = errandsBeneathOf(detail.threads, threadId);
  const listed = (threads: ReadonlyArray<ThreadSummary>) =>
    threads.map((thread) => (
      <View key={thread.id} style={local.errand}>
        <ListedErrand client={client} onOpen={onOpenThread} thread={thread} />
      </View>
    ));
  return (
    <View style={local.page}>
      {(errands.open.length > 0 || errands.archived.length > 0) && (
        <ScrollView contentContainerStyle={local.list} style={local.errands}>
          {errands.open.length > 0 && (
            <Text accessibilityRole="header" style={panel.groupLabel}>
              Errands
            </Text>
          )}
          {listed(errands.open)}
          {errands.archived.length > 0 && (
            <Text accessibilityRole="header" style={panel.groupLabel}>
              Archived errands
            </Text>
          )}
          {listed(errands.archived)}
        </ScrollView>
      )}
      {isRitual && (
        <Pressable accessibilityRole="button" onPress={() => setCompanionsOpen(true)} style={local.list}>
          <Text style={styles.link}>Companions</Text>
        </Pressable>
      )}
      {questPanelOf({ client, detail, onOpenMission, onSelectThread: onOpenThread, pages })}
    </View>
  );
}

const local = StyleSheet.create({
  // A reply line hangs indented from its message; listed here, it lines up with the panel's cards.
  errand: { marginLeft: -18 },
  errands: { flexGrow: 0, maxHeight: "40%" },
  head: { alignItems: "center", flexDirection: "row", gap: 8, paddingHorizontal: 16 },
  // The quest panel's own inset, so the errands and what follows them share one edge.
  list: { gap: 8, paddingHorizontal: 24, paddingTop: 20 },
  page: { flex: 1 },
  waiting: { paddingHorizontal: 24, paddingTop: 20 },
});
