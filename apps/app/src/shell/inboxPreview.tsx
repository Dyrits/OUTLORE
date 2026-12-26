import type { InboxRow, MissionId, ThreadId } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Text } from "react-native";
import { ChronicleTargetContext } from "../conversation/chronicleTarget";
import { PaneThread } from "../conversation/paneThread";
import { useShownThreadsRead } from "../conversation/useShownThreadsRead";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { Button } from "../ui/button";
import { ChannelPane } from "./channelPane";
import { openRowLabelOf } from "./inboxRowRules";
import { type InboxDestination, inboxDestinationOf, isRowConversationShown } from "./inboxRules";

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
 * The conversation the preview reads for a row: the quest's own, the errand's, or the Outpost's channel, by the same
 * queries the panes draw it with, so they share one answer. Null until it has loaded.
 */
function useShownConversation(client: ServiceClient, destination: InboxDestination) {
  const { activeRealmId } = useRealms();
  // A channel's conversation is a quest's, which its place names.
  const { data: place } = useServiceQuery(
    client,
    destination.kind === "channel"
      ? {
          _tag: "ReadGuildmaster",
          ...(destination.outpostId === null
            ? { channelId: null, realmId: activeRealmId }
            : { channelId: destination.outpostId }),
        }
      : null,
  );
  const { data } = useServiceQuery(
    client,
    destination.kind === "channel"
      ? place === null
        ? null
        : { _tag: "ReadMission", missionId: place.missionId, threadId: null }
      : {
          _tag: "ReadMission",
          missionId: destination.missionId,
          threadId: destination.kind === "errand" ? destination.threadId : null,
        },
  );
  return data;
}

/**
 * The conversation of the selected Inbox row, whatever it is (a quest, an errand, or an Outpost's channel), with its own
 * composer so that it can be read and answered in place, opened at the entry the row asks about. It is marked read once
 * it is shown, not when the row is selected: while it loads, or if it fails to, nothing was read; and again as messages
 * arrive in it. The button in its header leaves the Inbox for the conversation's own place.
 */
export function InboxPreview({ client, onOpenMission, onOpenRow, onOpenThread, outpostName, row }: InboxPreviewProps) {
  const destination = inboxDestinationOf(row);
  const shown = useShownConversation(client, destination);
  useShownThreadsRead(client, [row.threadId], isRowConversationShown(row, shown?.thread.id ?? null), shown);
  const open = <Button isPrimary={false} label={openRowLabelOf(row)} onPress={onOpenRow} />;
  return (
    <ChronicleTargetContext.Provider value={destination.target}>
      {destination.kind === "channel" ? (
        <ChannelPane
          channel={{ id: destination.outpostId, name: outpostName }}
          chrome={open}
          client={client}
          key={destination.outpostId ?? "borderlands"}
          onOpenMission={onOpenMission}
          onOpenThread={onOpenThread}
        />
      ) : destination.kind === "quest" ? (
        <QuestPreview
          client={client}
          missionId={destination.missionId}
          onOpenMission={onOpenMission}
          onOpenThread={(threadId) => onOpenThread(destination.missionId, threadId)}
          open={open}
        />
      ) : (
        <PaneThread
          chrome={open}
          client={client}
          key={destination.threadId}
          missionId={destination.missionId}
          onOpenMission={onOpenMission}
          onOpenThread={(threadId) => onOpenThread(destination.missionId, threadId)}
          threadId={destination.threadId}
        />
      )}
    </ChronicleTargetContext.Provider>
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
