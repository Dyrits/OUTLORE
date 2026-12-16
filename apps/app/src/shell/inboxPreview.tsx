import type { InboxRow, MissionId, ThreadId } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Text } from "react-native";
import { PaneThread } from "../conversation/paneThread";
import { useShownThreadsRead } from "../conversation/useShownThreadsRead";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { Button } from "../ui/button";
import { ChannelPane } from "./channelPane";
import { inboxDestinationOf } from "./inboxRules";

/** What the preview is given: the selected row, the Outpost's name when it has one, and how to open the row in full. */
export type InboxPreviewProps = {
  readonly client: ServiceClient;
  /** Opens a quest the conversation names, as it would from anywhere else in the window. */
  readonly onOpenMission: (missionId: MissionId) => void;
  /** Opens the selected row in its own place of the window, with its scroll target. */
  readonly onOpenRow: () => void;
  /** Opens an errand the conversation names. */
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  readonly outpostName: string;
  readonly row: InboxRow;
};

/**
 * The conversation of the selected Inbox row, whatever it is (a quest, an errand, or an Outpost's channel), with its own
 * composer so that it can be read and answered in place. Showing it marks it read, as opening it anywhere does; the
 * Open button in its header leaves the Inbox for the conversation's own place.
 */
export function InboxPreview({ client, onOpenMission, onOpenRow, onOpenThread, outpostName, row }: InboxPreviewProps) {
  useShownThreadsRead(client, [row.threadId], true);
  const destination = inboxDestinationOf(row);
  const open = <Button isPrimary={false} label="Open" onPress={onOpenRow} />;
  if (destination.kind === "channel") {
    return (
      <ChannelPane
        channel={{ id: destination.outpostId, name: outpostName }}
        chrome={open}
        client={client}
        key={destination.outpostId ?? "borderlands"}
        onOpenMission={onOpenMission}
        onOpenThread={onOpenThread}
      />
    );
  }
  if (destination.kind === "quest") {
    return (
      <QuestPreview
        client={client}
        missionId={destination.missionId}
        onOpenMission={onOpenMission}
        onOpenThread={(threadId) => onOpenThread(destination.missionId, threadId)}
        open={open}
      />
    );
  }
  return (
    <PaneThread
      chrome={open}
      client={client}
      key={destination.threadId}
      missionId={destination.missionId}
      onOpenMission={onOpenMission}
      onOpenThread={(threadId) => onOpenThread(destination.missionId, threadId)}
      threadId={destination.threadId}
    />
  );
}

/** A quest's own conversation: its top thread is read from the quest, as the quest column does. */
function QuestPreview({
  client,
  missionId,
  onOpenMission,
  onOpenThread,
  open,
}: {
  client: ServiceClient;
  missionId: MissionId;
  onOpenMission: (missionId: MissionId) => void;
  onOpenThread: (threadId: ThreadId) => void;
  open: ReactNode;
}) {
  const styles = useStyles();
  const { data, error } = useServiceQuery(client, { _tag: "ReadMission", missionId, threadId: null });
  const detail = data !== null && data.mission.id === missionId ? data : null;
  if (detail === null) return <Text style={styles.muted}>{error ?? "Loading the quest…"}</Text>;
  return (
    <PaneThread
      chrome={open}
      client={client}
      key={detail.thread.id}
      missionId={missionId}
      onOpenMission={onOpenMission}
      onOpenThread={onOpenThread}
      threadId={detail.thread.id}
    />
  );
}
