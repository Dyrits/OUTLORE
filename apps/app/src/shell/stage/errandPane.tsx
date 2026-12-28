import type { MissionId, ThreadId } from "@outlore/contracts";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { paneGutter } from "../../conversation/paneTabs";
import { PaneThread } from "../../conversation/paneThread";
import type { ServiceClient } from "../../foundation/client";
import { useStyles } from "../../foundation/styles";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { BackButton } from "./backButton";
import { isGone } from "./isGone";

/** An errand of the open quest, in the panel; it goes back to the quest once the errand is gone. */
export function ErrandPane({
  client,
  missionId,
  onBack,
  onGone,
  onOpenMission,
  onOpenThread,
  threadId,
}: {
  readonly client: ServiceClient;
  readonly missionId: MissionId;
  readonly onBack: () => void;
  /** Leaves the errand, once it is gone. */
  readonly onGone: () => void;
  /** Opens another quest from the errand. */
  readonly onOpenMission: (id: MissionId) => void;
  readonly onOpenThread: (threadId: ThreadId) => void;
  readonly threadId: ThreadId;
}) {
  const styles = useStyles();
  // The pane's own read; shared here to draw a way out before it answers, and to learn when the errand is gone.
  const { data, error, errorKind } = useServiceQuery(client, { _tag: "ReadMission", missionId, threadId });
  useEffect(() => {
    if (isGone(errorKind)) onGone();
  }, [errorKind, onGone]);
  const back = <BackButton label="Back to the quest" onPress={onBack} />;
  if (data?.thread.id !== threadId) {
    return (
      <View style={local.waiting}>
        <View style={local.head}>{back}</View>
        {error !== null && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
      </View>
    );
  }
  return (
    <PaneThread
      chrome={null}
      client={client}
      hasTabs={false}
      leading={back}
      missionId={missionId}
      onOpenMission={onOpenMission}
      onOpenThread={onOpenThread}
      threadId={threadId}
    />
  );
}

const local = StyleSheet.create({
  head: { alignItems: "center", flexDirection: "row" },
  waiting: { flex: 1, gap: 8, paddingHorizontal: paneGutter, paddingTop: 12 },
});
