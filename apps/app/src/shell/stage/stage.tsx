import type { MissionId, ThreadId } from "@outlore/contracts";
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import type { ServiceClient } from "../../foundation/client";
import { ChannelPane, type ChannelTabMemory } from "../channelPane";
import type { ChannelRequest } from "../location";
import type { OutpostListing } from "../questTree";

/** What the window hands the stage. */
export type StageProps = {
  readonly channelRequest?: ChannelRequest | null;
  readonly client: ServiceClient;
  readonly errandOpenCount?: number;
  readonly isParked?: boolean;
  /** The channel on the stage. */
  readonly listedChannel: { id: string | null; name: string } | undefined;
  readonly missionId: MissionId | null;
  readonly onOpenChannel: (listing: OutpostListing | null) => void;
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenMission: (id: MissionId) => void;
  readonly onOpenThread: (threadId: ThreadId | null) => void;
  readonly openCount?: number;
  readonly openThread: ThreadId | null;
  readonly tabMemory?: ChannelTabMemory | undefined;
};

/** The Outpost's channel alone, until the side panel that shows quests and errands stands beside it. */
export const Stage = memo(function Stage({
  client,
  listedChannel,
  onOpenErrand,
  onOpenMission,
  tabMemory,
}: StageProps) {
  const channel = listedChannel ?? { id: null, name: "Borderlands" };
  return (
    <View style={local.stage}>
      <ChannelPane
        channel={channel}
        client={client}
        key={channel.id ?? "borderlands"}
        onOpenMission={onOpenMission}
        onOpenThread={onOpenErrand}
        tabMemory={tabMemory}
      />
    </View>
  );
});

const local = StyleSheet.create({
  stage: { flex: 1 },
});
