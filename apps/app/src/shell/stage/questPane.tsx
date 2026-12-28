import type { MissionId, ThreadId } from "@outlore/contracts";
import { type ReactNode, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { paneGutter } from "../../conversation/paneTabs";
import { PaneThread } from "../../conversation/paneThread";
import { messageOf, type ServiceClient } from "../../foundation/client";
import { useStyles } from "../../foundation/styles";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { isGone } from "./isGone";

/** What the open quest's pane is given. */
export type QuestPaneProps = {
  readonly client: ServiceClient;
  /** Drawn at the head of the title: the way back to the list of quests. */
  readonly leading: ReactNode;
  readonly missionId: MissionId;
  /** Leaves the quest, once it is gone. */
  readonly onGone: () => void;
  /** Opens another quest from the quest's details. */
  readonly onOpenMission: (id: MissionId) => void;
  /** Opens an errand of the quest. */
  readonly onOpenThread: (threadId: ThreadId) => void;
  /** The quest's own thread, once known. */
  readonly threadId: ThreadId | null;
};

/** The open quest in the panel, with Restore while it is archived. */
export function QuestPane({
  client,
  leading,
  missionId,
  onGone,
  onOpenMission,
  onOpenThread,
  threadId,
}: QuestPaneProps) {
  const styles = useStyles();
  // The quest's own read says when it is archived or gone.
  const { data, error, errorKind, refresh } = useServiceQuery(client, {
    _tag: "ReadMission",
    missionId,
    threadId: null,
  });
  const isArchived = data?.mission.id === missionId && data.mission.state === "Archived";
  // Track restore pending state and errors separately per quest so switching quests never drops or leaks in-flight state.
  const [restoreByQuest, setRestoreByQuest] = useState<
    Readonly<Record<string, { readonly failure: string | null; readonly isRestoring: boolean }>>
  >({});
  const currentRestore = Object.hasOwn(restoreByQuest, missionId) ? restoreByQuest[missionId] : null;
  const isRestoring = currentRestore?.isRestoring ?? false;
  const restoreFailure = currentRestore?.failure ?? null;
  const restore = () => {
    const restoringId = missionId;
    setRestoreByQuest((previous) => ({ ...previous, [restoringId]: { failure: null, isRestoring: true } }));
    client.request({ _tag: "ReopenMission", missionId: restoringId }).then(
      () => setRestoreByQuest((previous) => ({ ...previous, [restoringId]: { failure: null, isRestoring: false } })),
      (reason) =>
        setRestoreByQuest((previous) => ({
          ...previous,
          [restoringId]: { failure: messageOf(reason), isRestoring: false },
        })),
    );
  };

  useEffect(() => {
    if (isGone(errorKind)) onGone();
  }, [errorKind, onGone]);

  // The quest's own read answers after the previous one; keep the way out and any read error accessible while waiting.
  if (threadId === null) {
    return (
      <View style={local.waiting}>
        <View style={local.head}>{leading}</View>
        {error !== null && (
          <View style={local.row}>
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
            <Pressable accessibilityRole="button" onPress={refresh}>
              <Text style={styles.link}>Retry</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }
  return (
    <View style={local.pane}>
      {isArchived && (
        <View style={local.archived}>
          <Text style={styles.muted}>This quest is archived.</Text>
          <Pressable accessibilityRole="button" disabled={isRestoring} onPress={restore}>
            <Text style={styles.link}>Restore</Text>
          </Pressable>
        </View>
      )}
      {restoreFailure !== null && (
        <Text accessibilityRole="alert" style={[styles.error, local.archived]}>
          {restoreFailure}
        </Text>
      )}
      <PaneThread
        chrome={null}
        client={client}
        hasTabs={false}
        key={missionId}
        leading={leading}
        missionId={missionId}
        onOpenMission={onOpenMission}
        onOpenThread={onOpenThread}
        threadId={threadId}
      />
    </View>
  );
}

const local = StyleSheet.create({
  archived: { alignItems: "center", flexDirection: "row", gap: 8, paddingHorizontal: paneGutter, paddingTop: 12 },
  head: { alignItems: "center", flexDirection: "row", gap: 8 },
  pane: { flex: 1 },
  row: { alignItems: "center", flexDirection: "row", gap: 8 },
  waiting: { flex: 1, gap: 8, paddingHorizontal: paneGutter, paddingTop: 12 },
});
