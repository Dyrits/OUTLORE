import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { paneGutter } from "../../conversation/paneTabs";
import type { ServiceClient } from "../../foundation/client";
import { inOutpostOf } from "../../foundation/outpostFilter";
import { allMissions } from "../../foundation/queries";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { ChannelHistory } from "../channelHistory";
import { ChannelRituals } from "../channelRituals";
import { OutpostSection } from "../outpostSection";

/** A section of a channel, each a tab the panel can add; only an Outpost has one about itself. */
type ChannelSectionName = "History" | "Outpost" | "Rituals";

/** One of the channel's sections, filling the panel under its tab. */
export function ChannelSection({
  client,
  name,
  onOpenMission,
  onOpenThread,
  outpostId,
}: {
  readonly client: ServiceClient;
  readonly name: ChannelSectionName;
  readonly onOpenMission: (id: MissionId) => void;
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  readonly outpostId: string | null;
}) {
  const id = outpostId === null ? null : WorkspaceId.make(outpostId);
  const { data } = useServiceQuery(client, allMissions);
  const outpost = data?.workspaces.find((each) => each.id === id) ?? null;
  const [isLoreOpen, setLoreOpen] = useState(false);
  return (
    <View style={layout.section}>
      {name === "Rituals" ? (
        <ChannelRituals client={client} onOpen={onOpenMission} outpostId={id} />
      ) : name === "History" ? (
        <ChannelHistory client={client} onOpen={onOpenMission} onOpenThread={onOpenThread} outpostId={id} />
      ) : outpost === null ? null : (
        <OutpostSection
          client={client}
          isLoreOpen={isLoreOpen}
          missions={inOutpostOf(data?.missions ?? [], outpost.id, "Quest")}
          onLore={setLoreOpen}
          onOpenMission={onOpenMission}
          outpost={outpost}
        />
      )}
    </View>
  );
}

const layout = StyleSheet.create({
  section: { flex: 1, gap: 8, paddingHorizontal: paneGutter, paddingTop: 8 },
});
