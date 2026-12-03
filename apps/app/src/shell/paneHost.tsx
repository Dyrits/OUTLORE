import { ThreadId } from "@outlore/contracts";
import { memo, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { OpenPanes } from "../conversation/replyLine";
import { useShownThreadsRead } from "../conversation/useShownThreadsRead";
import { useActiveHost } from "../foundation/hostContext";
import { useIslandFrame } from "../foundation/islands";
import { makeThemedStyles } from "../foundation/theme";
import { pinActionOf } from "../quests/pinAction";
import { localHostKey } from "../realms";
import { type LayoutBounds, PaneTreeHost, paneIdsOf, usePaneTree } from "./arrangement";
import { closedPaneScopeOf } from "./arrangement/closedPanes";
import { PaneDropZone } from "./paneDrag";
import type { PaneHostProps } from "./paneHostProps";
import {
  childControlsOf,
  paneKindOf,
  paneNotchOf,
  paneTitleOf,
  type QuestPanesInfo,
  shownThreadIdsOf,
} from "./paneHostRules";
import { channelId, starterId } from "./paneIds";
import { notchesWithChannelOf, paneControlsOf, rowEndPaneIdsOf } from "./paneMarks";
import { PaneNotice, usePaneNotice } from "./paneNotice";
import { PaneButton } from "./paneStrip";
import { QuestPane } from "./questPanes";
import { noDragRegion } from "./topBar";
import { useListRequest } from "./useListRequest";
import { usePaneAsks } from "./usePaneAsks";
import { usePaneCommands } from "./usePaneCommands";
import { usePaneOpening } from "./usePaneOpening";
import { usePaneRequests } from "./usePaneRequests";
import { useQuestPanes } from "./useQuestPanes";

/** How far from the window's right edge the Equal widths button sits in the Islands layout: past the Workshop button. */
const topBarEndReach = 42;

const auxiliaryPaneIds = [channelId];
const transientPaneIds = [starterId];
const unmeasured: LayoutBounds = { height: 0, width: 0 };

/**
 * Shows the open quest's panes as the owner arranged them on this device (realm-workspaces): a split tree of up to
 * 4 columns and 2 rows, saved for each quest. With no quest it shows the channel alone, so opening the first quest
 * keeps the channel's pane mounted with its tab, scroll and queries.
 */
export const PaneHost = memo(function PaneHost({
  client,
  errandsRequest,
  isChannelOpen = false,
  isParked = false,
  listedChannel,
  missionId,
  onChannelOpen,
  onOpenErrand,
  onOpenMission,
  onOpenThread,
  onSplitHandled,
  openCount = 0,
  openThread,
  pendingPaneSplit,
  questTabMemory,
  questsRequest = null,
  reopenPaneCount,
  tabMemory,
}: PaneHostProps) {
  const local = useLocalStyles();
  const islands = useIslandFrame();
  // The key of the connected host, which a Realm card carries too: right even before the host has listed its Realms.
  const hostKey = useActiveHost().hostId ?? localHostKey;
  const quest = useQuestPanes({ client, listedChannel, missionId, onOpenMission, openThread });
  const { channel, detail, mission, topThreadId } = quest;
  const questId = topThreadId === null ? null : missionId;
  const [bounds, setBounds] = useState(unmeasured);
  const tree = usePaneTree({
    auxiliaryPaneIds,
    bounds,
    hostKey,
    // A quest still loading shows the channel alone if it was open, and nothing otherwise.
    initialPaneId: topThreadId ?? (missionId === null || isChannelOpen ? channelId : null),
    isPaneListComplete: detail !== null,
    keptPaneId: questId !== null && isChannelOpen ? channelId : null,
    questId,
    transientPaneIds,
    validPaneIds: quest.allowedPaneIds,
  });
  // An archived quest is not among the listed ones, so its own read names it.
  const shownMission = mission ?? detail?.mission ?? null;
  const info: QuestPanesInfo = {
    channel,
    mission: shownMission,
    missions: quest.missions,
    threads: quest.threads,
    topThreadId: topThreadId ?? "",
  };
  const scope = questId === null ? null : closedPaneScopeOf(hostKey, questId);
  const notice = usePaneNotice();
  const opening = usePaneOpening({
    notify: notice.notify,
    scope,
    titleOf: (paneId) => paneTitleOf(paneId, info),
    topThreadId,
    tree,
  });
  const { focused, paneIds, showPane } = opening;
  const isMeasured = bounds.width > 0;
  const { listRequest, openList } = useListRequest(isMeasured ? tree.slots.map((slot) => slot.paneId) : []);
  const ask = usePaneRequests({
    allowedPaneIds: detail === null ? null : quest.allowedPaneIds,
    onSplitHandled,
    perform: opening.perform,
    topThreadId,
    watch: { missionId, openCount, openThread, splitThread: pendingPaneSplit },
  });
  const { actions, hasClosedPanes } = usePaneCommands({
    allowedPaneIds: quest.allowedPaneIds,
    ask,
    client,
    mission,
    missionId,
    notify: notice.notify,
    onOpenErrand,
    onOpenMission,
    onSelectThread: onOpenThread,
    opening,
    openList,
    openThread,
    scope,
    topThreadId,
    tree,
  });

  const hasChannel = paneIds.includes(channelId);
  const isArranged = tree.arrangement !== null;
  useEffect(() => {
    if (isArranged) onChannelOpen?.(hasChannel);
  }, [hasChannel, isArranged, onChannelOpen]);

  usePaneAsks({
    actions,
    errandsRequest,
    questPaneId: questId === null ? null : topThreadId,
    questsRequest,
    reopenPaneCount,
  });

  const shownThreadIds = useMemo(
    () => new Set(topThreadId === null ? [] : shownThreadIdsOf(tree.slots, topThreadId).map((id) => ThreadId.make(id))),
    [topThreadId, tree.slots],
  );
  // A conversation shown in a pane is read (CHG-0569), again after each change; parked panes are out of sight, so wait.
  // Until the quest's thread list arrives, a saved pane may hold an errand the quest no longer shows.
  useShownThreadsRead(client, shownThreadIds, !isParked && detail !== null, detail);

  const hasMultiplePanes = paneIds.length > 1;
  const pinLabel = mission === null ? null : (pinActionOf(mission)?.label ?? null);
  const isRitual = shownMission?.ritual != null;
  const controlsOf = (paneId: string) =>
    paneControlsOf(paneId, {
      arrangement: tree.arrangement,
      canStartErrand: questId !== null && !isRitual,
      hasClosedPanes,
      hasMultiplePanes,
      hasQuest: missionId !== null,
      pinLabel,
      slots: tree.slots,
    });
  const notches = notchesWithChannelOf(tree.notches, {
    firstShownPaneId: tree.slots[0]?.paneId,
    isChannelAway: missionId !== null && !hasChannel,
  });
  const rowEnds = rowEndPaneIdsOf(tree.slots);
  const controlsBesidePane = (paneId: string) =>
    !rowEnds.has(paneId)
      ? []
      : childControlsOf(
          paneKindOf(paneId, info.topThreadId),
          { ...info, isRitual },
          {
            openList: () => actions.openList(paneId),
            startErrand: () => actions.startErrand(paneId),
            startQuest: () => void quest.startQuest(),
          },
        );
  // The Islands layout floats each pane with the layout's gap around it, flush with the edges of the content.
  const inset = islands === null ? 0 : islands.gap / 2;
  return (
    <OpenPanes.Provider value={shownThreadIds}>
      {hasMultiplePanes && (
        <View
          style={
            islands === null
              ? [local.toolbar, local.toolbarFlat]
              : // Over the top bar's empty middle, beside the Workshop button, so the islands all start at one height.
                [local.toolbarIslands, { right: topBarEndReach - islands.gap }, noDragRegion]
          }
        >
          <PaneButton glyph="↔" label="Equal widths" onPress={tree.equalize} />
        </View>
      )}
      <View style={[local.stage, { margin: -inset }]}>
        <PaneTreeHost
          controlsOfPane={controlsBesidePane}
          dividers={tree.dividers}
          folded={isMeasured ? tree.folded : []}
          notches={notches}
          notchOfPane={(paneId) => paneNotchOf(paneId, info)}
          onBoundsChange={setBounds}
          onResize={tree.resize}
          onResizeEnd={tree.commitResize}
          onReveal={showPane}
          paneOrder={tree.arrangement === null ? [] : paneIdsOf(tree.arrangement)}
          renderPane={(paneId) => (
            <PaneDropZone
              onDropConversation={(conversation, edge) => actions.dropConversation(conversation, paneId, edge)}
              onDropPane={(dragged, edge) => actions.move(dragged, paneId, edge)}
            >
              <QuestPane
                actions={actions}
                client={client}
                controlsOf={controlsOf}
                focusedPaneId={isParked ? null : focused}
                listRequest={listRequest}
                missionId={missionId}
                onOpenMission={onOpenMission}
                paneId={paneId}
                quest={quest}
                questTabMemory={questTabMemory}
                tabMemory={tabMemory}
              />
            </PaneDropZone>
          )}
          slots={isMeasured ? tree.slots : []}
        />
        <PaneNotice onDismiss={notice.dismiss} text={notice.text} />
      </View>
    </OpenPanes.Provider>
  );
});

const useLocalStyles = makeThemedStyles((colors) => ({
  stage: { flex: 1 },
  toolbar: { alignItems: "flex-end", paddingHorizontal: 8 },
  toolbarFlat: { backgroundColor: colors.page, borderBottomWidth: 1, borderColor: colors.edge },
  toolbarIslands: { position: "absolute", top: -33, zIndex: 5 },
}));
