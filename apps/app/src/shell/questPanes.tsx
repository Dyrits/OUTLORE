import { type MissionId, ThreadId } from "@outlore/contracts";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { listedErrandsOf } from "../conversation/errandRoster";
import type { QuestTabMemory } from "../conversation/questTabMemory";
import type { ServiceClient } from "../foundation/client";
import { channelId, starterId } from "./arrangement";
import { ChannelPane, type ChannelTabMemory, QuestStartFailure } from "./channelPane";
import { ErrandStarter } from "./errandStarter";
import { PaneChrome, type PaneControls } from "./paneChrome";
import { ThreadSlot } from "./threadSlot";
import type { useQuestPanes } from "./useQuestPanes";
import type { PaneActions } from "./useStableActions";

type ListRequest = { readonly id: string } | null;

/** What every pane of the open quest is drawn from. */
export type QuestPaneProps = {
  readonly actions: PaneActions;
  readonly client: ServiceClient;
  readonly controlsOf: (paneId: string) => PaneControls;
  readonly focusedPaneId: string | null;
  readonly listRequest: ListRequest;
  readonly missionId: MissionId | null;
  readonly onOpenMission: (missionId: MissionId) => void;
  readonly quest: ReturnType<typeof useQuestPanes>;
  readonly questTabMemory: QuestTabMemory;
  readonly tabMemory: ChannelTabMemory | undefined;
};

/** The content of one pane: the outpost's channel, the errand starter, or a thread's conversation. */
export function QuestPane({ paneId, ...props }: QuestPaneProps & { paneId: string }) {
  if (paneId === channelId) return <ChannelSlot {...props} />;
  if (paneId === starterId) return <StarterSlot {...props} />;
  const { missionId, quest } = props;
  // A quest's own panes wait for a quest to open.
  if (missionId === null || quest.topThreadId === null) return null;
  const isQuest = paneId === quest.topThreadId;
  const { hasQuest: _, ...controls } = props.controlsOf(paneId);
  return (
    <ThreadSlot
      {...controls}
      actions={props.actions}
      client={props.client}
      isFocused={paneId === props.focusedPaneId}
      isQuest={isQuest}
      listRequest={props.listRequest?.id === paneId ? props.listRequest : void 0}
      missionId={missionId}
      onOpenMission={props.onOpenMission}
      questPaneId={quest.topThreadId}
      tabMemory={props.questTabMemory}
      threadId={ThreadId.make(paneId)}
    />
  );
}

function ChannelSlot(props: QuestPaneProps) {
  const { actions, quest } = props;
  const { canSplitDown, canSplitRight, hasClosedPanes, hasMultiplePanes, hasQuest, movableEdges, pinLabel } =
    props.controlsOf(channelId);
  const chrome = useMemo(
    () => (
      <PaneChrome
        actions={actions}
        canSplitDown={canSplitDown}
        canSplitRight={canSplitRight}
        hasClosedPanes={hasClosedPanes}
        hasMultiplePanes={hasMultiplePanes}
        hasQuest={hasQuest}
        movableEdges={movableEdges}
        paneId={channelId}
        paneKind="channel"
        pinLabel={pinLabel}
      />
    ),
    [actions, canSplitDown, canSplitRight, hasClosedPanes, hasMultiplePanes, hasQuest, movableEdges, pinLabel],
  );
  return (
    <View onPointerDown={() => actions.focus(channelId)} style={local.fill}>
      <ChannelPane
        channel={quest.channel}
        chrome={chrome}
        client={props.client}
        listRequest={props.listRequest?.id === channelId ? props.listRequest : void 0}
        onOpenMission={actions.openChannelQuest}
        onOpenThread={actions.openChannelThread}
        openMission={props.missionId ?? void 0}
        tabMemory={props.tabMemory}
      />
      <QuestStartFailure failure={quest.startFailure} />
    </View>
  );
}

function StarterSlot(props: QuestPaneProps) {
  const { actions, quest } = props;
  const errands = useMemo(() => listedErrandsOf(quest.threads), [quest.threads]);
  const { hasMultiplePanes, movableEdges } = props.controlsOf(starterId);
  const chrome = useMemo(
    () => (
      <PaneChrome
        actions={actions}
        canSplitDown={false}
        canSplitRight={false}
        hasClosedPanes={false}
        hasMultiplePanes={hasMultiplePanes}
        hasQuest
        movableEdges={movableEdges}
        paneId={starterId}
        paneKind="starter"
        pinLabel={null}
      />
    ),
    [actions, hasMultiplePanes, movableEdges],
  );
  return (
    <View onPointerDown={() => actions.focus(starterId)} style={local.fill}>
      <ErrandStarter
        chrome={chrome}
        client={props.client}
        errands={errands}
        onOpened={(threadId) => actions.openThread(starterId, threadId)}
        parent={quest.detail?.thread ?? null}
      />
    </View>
  );
}

const local = StyleSheet.create({ fill: { flex: 1 } });
