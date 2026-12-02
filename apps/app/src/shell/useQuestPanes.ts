import { type MissionId, type ThreadSummary, WorkspaceId } from "@outlore/contracts";
import { useMemo, useRef } from "react";
import type { ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { listedPaneIdsOf } from "./paneHostRules";
import { useStartQuest } from "./useStartQuest";
import { channelOf } from "./windowView";

const noThreads: ReadonlyArray<ThreadSummary> = [];

/** What the pane host reads of the open quest: its threads, its outpost's channel, and the panes it allows. */
export function useQuestPanes({
  client,
  listedChannel,
  missionId,
  onOpenMission,
  openThread,
}: {
  client: ServiceClient;
  listedChannel: { id: string | null; name: string } | undefined;
  missionId: MissionId | null;
  onOpenMission: (missionId: MissionId) => void;
  openThread: string | null;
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
  const threads = detail?.threads ?? noThreads;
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
  const { failure: startFailure, start: startQuest } = useStartQuest(
    client,
    channel.id === null ? null : WorkspaceId.make(channel.id),
    onOpenMission,
  );
  const allowedPaneIds = useMemo(
    () => (topThreadId === null ? null : listedPaneIdsOf(threads, topThreadId, openThread)),
    [openThread, threads, topThreadId],
  );
  return {
    allowedPaneIds,
    channel,
    detail,
    mission,
    missions: missionList?.missions ?? [],
    startFailure,
    startQuest,
    threads,
    topThreadId,
  };
}
