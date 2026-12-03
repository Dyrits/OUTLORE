import type { MissionId, ThreadId } from "@outlore/contracts";
import { memo, useCallback, useMemo } from "react";
import { View } from "react-native";
import { PaneThread } from "../conversation/paneThread";
import type { QuestTabMemory } from "../conversation/questTabMemory";
import type { ServiceClient } from "../foundation/client";
import { makeThemedStyles } from "../foundation/theme";
import { channelId } from "./arrangement";
import { PaneChrome, type PaneControls } from "./paneChrome";
import type { PaneActions } from "./useStableActions";

/**
 * One thread's pane among the quest's panes: every prop is a value or a callback that keeps its identity,
 * so the pane renders again only when its own conversation or its own controls change, never for a neighbor's.
 */
export const ThreadSlot = memo(function ThreadSlot({
  actions,
  canSplitDown,
  canSplitRight,
  client,
  hasClosedPanes,
  hasMultiplePanes,
  isFocused,
  isQuest,
  listRequest,
  missionId,
  movableEdges,
  onOpenMission,
  pinLabel,
  questPaneId,
  tabMemory,
  threadId,
}: Omit<PaneControls, "hasQuest"> & {
  actions: PaneActions;
  client: ServiceClient;
  isFocused: boolean;
  isQuest: boolean;
  listRequest: object | undefined;
  missionId: MissionId;
  onOpenMission: (missionId: MissionId) => void;
  /** The quest's own pane, whose Errands tab an errand's title leads to. */
  questPaneId: string;
  /** The tab the last quest's pane showed, used by a quest's pane only: an errand's tabs are its own. */
  tabMemory: QuestTabMemory;
  threadId: ThreadId;
}) {
  const local = useLocalStyles();
  const chrome = useMemo(
    () => (
      <PaneChrome
        actions={actions}
        canSplitDown={canSplitDown}
        canSplitRight={canSplitRight}
        hasClosedPanes={hasClosedPanes}
        hasMultiplePanes={hasMultiplePanes}
        hasQuest
        movableEdges={movableEdges}
        paneId={threadId}
        paneKind={isQuest ? "quest" : "errand"}
        pinLabel={pinLabel}
      />
    ),
    [actions, canSplitDown, canSplitRight, hasClosedPanes, hasMultiplePanes, isQuest, movableEdges, pinLabel, threadId],
  );
  const onStartErrand = useCallback(() => actions.startErrand(threadId), [actions, threadId]);
  const onOpenThread = useCallback((opened: ThreadId) => actions.openThread(threadId, opened), [actions, threadId]);
  // The title leads to the parent's tab: a quest's Quests tab in the channel, an errand's Errands tab in its quest.
  const parentPaneId = isQuest ? channelId : questPaneId;
  const onShowParent = useCallback(() => actions.openList(parentPaneId), [actions, parentPaneId]);
  const onPointerDown = useCallback(() => actions.focus(threadId), [actions, threadId]);
  return (
    <View onPointerDown={onPointerDown} style={[local.content, isFocused && hasMultiplePanes && local.focused]}>
      <PaneThread
        chrome={chrome}
        client={client}
        listRequest={listRequest}
        missionId={missionId}
        onNewErrand={isQuest ? void 0 : onStartErrand}
        onOpenMission={onOpenMission}
        onOpenThread={onOpenThread}
        onShowParent={onShowParent}
        onStartErrand={onStartErrand}
        tabMemory={isQuest ? tabMemory : void 0}
        threadId={threadId}
      />
    </View>
  );
});

const useLocalStyles = makeThemedStyles((colors) => ({
  content: { flex: 1 },
  focused: { backgroundColor: colors.page },
}));
