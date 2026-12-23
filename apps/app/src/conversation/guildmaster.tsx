import type { MissionId, ThreadId, Viewing, WorkspaceId } from "@outlore/contracts";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms/index";
import { ChroniclerChat } from "./chroniclerChat";
import { ChannelHeader } from "./chroniclerHeader";
import { useChroniclerStyles } from "./chroniclerStyles";
import type { CompanionsTab } from "./companionsTabLayout";

/**
 * A channel's conversation, of an Outpost or of a Realm's Borderlands.
 * Its assistant sends a request to a quest that already fits or opens one, shown as a reply line under the message
 * (quest coordination).
 */
export function ChroniclerConversation({
  alternateBody,
  channel,
  chrome,
  client,
  companions,
  onBack,
  onOpenMission,
  onOpenThread,
  onRevealTarget,
  tabs,
  viewing,
}: {
  /** Shown in place of the conversation and its composer, under the tabs (an outpost's Quests tab); undefined shows the conversation. */
  alternateBody?: ReactNode;
  channel: { id: WorkspaceId | null; name: string };
  /** The buttons at the end of the header, which the pane that holds the conversation chooses. */
  chrome: ReactNode;
  client: ServiceClient;
  companions?: CompanionsTab | undefined;
  onBack?: (() => void) | undefined;
  onOpenMission: (id: MissionId) => void;
  onOpenThread?: ((missionId: MissionId, threadId: ThreadId) => void) | undefined;
  /** Called when a ChronicleTarget points at this channel's conversation so the pane can switch to its Missives tab. */
  onRevealTarget?: (() => void) | undefined;
  /** The tabs under the header, which the pane that holds the conversation chooses. */
  tabs?: ReactNode;
  /** The screen the panel is open beside, which Chronicler reads with each message. */
  viewing: Viewing;
}) {
  const styles = useStyles();
  const local = useChroniclerStyles();
  const realms = useRealms();
  const { data: place, error } = useServiceQuery(client, {
    _tag: "ReadGuildmaster",
    ...(channel.id === null ? { channelId: null, realmId: realms.activeRealmId } : { channelId: channel.id }),
  });
  if (place === null)
    return (
      <View style={local.page}>
        {onBack !== undefined && <ChannelHeader name={channel.name} onBack={onBack} />}
        <Text style={styles.muted}>{error ?? "Opening the conversation…"}</Text>
      </View>
    );
  return (
    <ChroniclerChat
      alternateBody={alternateBody}
      channel={channel}
      chrome={chrome}
      client={client}
      companions={companions}
      key={place.threadId}
      onBack={onBack}
      onOpenMission={onOpenMission}
      {...(onOpenThread === undefined ? {} : { onOpenThread })}
      onRevealTarget={onRevealTarget}
      place={place}
      tabs={tabs}
      viewing={viewing}
    />
  );
}
