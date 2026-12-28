import type { MissionId } from "@outlore/contracts";
import { useMemo, useRef } from "react";
import type { ServiceClient } from "../../foundation/client";
import { listedMissions } from "../../foundation/queries";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { channelOf } from "../windowView";

/** What the stage reads of the open quest: its read, its own thread, and its Outpost's channel. */
export function useStageQuest({
  client,
  listedChannel,
  missionId,
}: {
  client: ServiceClient;
  listedChannel: { id: string | null; name: string } | undefined;
  missionId: MissionId | null;
}) {
  const { data } = useServiceQuery(
    client,
    missionId === null ? null : { _tag: "ReadMission", missionId, threadId: null },
  );
  const { data: missionList } = useServiceQuery(client, listedMissions);
  // While the next quest loads, the read still answers for the previous one.
  const detail = data !== null && data.mission.id === missionId ? data : null;
  const mission = missionList?.missions.find((entry) => entry.id === missionId) ?? null;
  const topThreadId = missionId === null ? null : (mission?.topThreadId ?? detail?.thread.id ?? null);
  // Resolve the quest's outpost from the cached mission list so the channel never flashes Borderlands while the quest loads.
  const source = missionId === null ? null : (mission ?? detail?.mission ?? null);
  const hasChannelSource = missionId === null || source !== null;
  const workspaceId = missionId === null ? listedChannel?.id : source?.workspaceId;
  const workspaceName = missionId === null ? listedChannel?.name : source?.workspaceName;
  const resolvedChannel = useMemo(
    () => (hasChannelSource ? channelOf(workspaceId, workspaceName) : null),
    [hasChannelSource, workspaceId, workspaceName],
  );
  const lastChannel = useRef<{ id: string | null; name: string } | null>(null);
  if (resolvedChannel !== null) lastChannel.current = resolvedChannel;
  const fallbackChannel = useMemo(() => channelOf(void 0, void 0), []);
  const channel = resolvedChannel ?? lastChannel.current ?? fallbackChannel;
  return { channel, detail, topThreadId };
}
