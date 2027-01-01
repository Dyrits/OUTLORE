import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { OpenPanes } from "../../conversation/replyLine";
import { useShownThreadsRead } from "../../conversation/useShownThreadsRead";
import type { ServiceClient } from "../../foundation/client";
import { useFrameRoles } from "../../foundation/frameRoles";
import { inOutpostOf } from "../../foundation/outpostFilter";
import { listedMissions } from "../../foundation/queries";
import { useServiceQuery } from "../../foundation/useServiceQuery";
import { useRealms } from "../../realms";
import { SidePanelButton } from "../../ui/questHeaderButtons";
import { ChannelPane, type ChannelTabMemory } from "../channelPane";
import { EdgeResizer } from "../edgeResizer";
import { rememberLastOutpost } from "../lastOutpost";
import type { ChannelRequest } from "../location";
import type { OutpostListing } from "../questTree";
import { readPaneWidth, rememberPaneWidth, sidePanelWidthKey } from "../railStorage";
import { useRecentQuestRecord } from "../useRecentQuestRecord";
import { useStartQuest } from "../useStartQuest";
import { PanelBody } from "./panelBody";
import { panelTabsOf, shownTabOf, tabsToAddOf } from "./panelTabs";
import { useEscapeShrink, useFocusBackOnClose, useFocusKeptOnChange } from "./sideFocus";
import { SidePanel } from "./sidePanel";
import { minPaneWidth, needingErrandCountOf, needsOwner, panelViewOf, shownThreadOf, sideWidthOf } from "./stageRules";
import { StageSlot, stageFrameIdOf } from "./stageSlot";
import { usePanelState } from "./usePanelState";
import { useStageFrame } from "./useStageFrame";
import { useStageQuest } from "./useStageQuest";

/** What the window hands the stage. */
export type StageProps = {
  /** What the window last asked of the channel's place: each new one gives an expanded panel's room back to the channel. */
  readonly channelRequest?: ChannelRequest | null;
  readonly client: ServiceClient;
  /** Incremented each time the window names an errand, also the one already open. */
  readonly errandOpenCount?: number;
  /** True while another screen covers the stage. */
  readonly isParked?: boolean;
  /** The channel shown while no quest is open. */
  readonly listedChannel: { id: string | null; name: string } | undefined;
  readonly missionId: MissionId | null;
  readonly onOpenChannel: (listing: OutpostListing | null) => void;
  /** Opens an errand of a quest, from the channel's messages or the History. */
  readonly onOpenErrand: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onOpenMission: (id: MissionId) => void;
  /** Opens a thread of the open quest, or null for the quest alone. */
  readonly onOpenThread: (threadId: ThreadId | null) => void;
  /** Incremented each time the owner opens a quest the window did not have open. */
  readonly openCount?: number;
  /** The errand named by the window, if any. */
  readonly openThread: ThreadId | null;
  readonly tabMemory?: ChannelTabMemory | undefined;
};

/**
 * The stage of the wide window (realm-workspaces, CHG-1088): the Outpost's channel, with one panel on the right. The
 * panel lists the Outpost's quests and opens one in place, with a way back; its Details tab says what is known about
 * that quest, and its plus adds the channel's and the quest's other views as tabs. The channel stays mounted whatever the panel shows, so it keeps its scroll and draft.
 */
export const Stage = memo(function Stage({
  channelRequest = null,
  client,
  errandOpenCount = 0,
  isParked = false,
  listedChannel,
  missionId,
  onOpenChannel,
  onOpenErrand,
  onOpenMission,
  onOpenThread,
  openCount = 0,
  openThread,
  tabMemory,
}: StageProps) {
  const roles = useFrameRoles();
  const { width: windowWidth } = useWindowDimensions();
  const { frame, room } = useStageFrame();
  const { activeRealm } = useRealms();
  const { channel, topThreadId, detail } = useStageQuest({ client, listedChannel, missionId });

  const panel = usePanelState({
    channelRequest,
    errandOpenCount,
    isQuestOpen: missionId !== null,
    openCount,
    window: client,
  });
  const { hidePanel, isExpanded, isPanelShown, markOwnChannelRequest, setTab, showPanel, toggleExpand } = panel;
  const subject = { isOutpost: channel.id !== null, isQuestOpen: missionId !== null };
  const tabs = panelTabsOf(panel.addedTabs, subject);
  const tab = shownTabOf(panel.tab, tabs);

  const view = panelViewOf({ missionId, openThread, topThreadId });
  const errandThreadId = view === "errand" ? openThread : null;
  const closeErrand = useCallback(() => onOpenThread(null), [onOpenThread]);
  const showList = useCallback(() => {
    markOwnChannelRequest();
    onOpenChannel(channel.id === null ? null : { id: channel.id, name: channel.name });
  }, [channel.id, channel.name, markOwnChannelRequest, onOpenChannel]);
  const openThreadInQuests = useCallback(
    (threadId: ThreadId) => {
      setTab("Quests");
      onOpenThread(threadId);
    },
    [onOpenThread, setTab],
  );

  useEscapeShrink(!isParked && isPanelShown && isExpanded, toggleExpand);
  useFocusBackOnClose(isPanelShown, stageFrameIdOf("channel"));
  useFocusKeptOnChange(`${isPanelShown}:${tab}:${missionId}:${errandThreadId}`, stageFrameIdOf("panel"));

  const [chosenWidth, setChosenWidth] = useState<number | null>(() => readPaneWidth(sidePanelWidthKey, 0) || null);
  const sideWidth = sideWidthOf({ chosen: chosenWidth, room });

  useRecentQuestRecord(activeRealm.hostId, missionId, openCount);
  // The Outpost the stage stands on is the one the wide window last showed, which its Home opens on.
  useEffect(() => {
    rememberLastOutpost(
      { hostKey: activeRealm.hostId, realmId: `${activeRealm.id}` },
      { id: channel.id, name: channel.name },
    );
  }, [activeRealm.hostId, activeRealm.id, channel.id, channel.name]);

  const shownThreadId = shownThreadOf({
    isConversationShown: isPanelShown && tab === "Quests",
    openThread,
    topThreadId,
    view,
  });
  const shownThreadIds = useMemo(() => new Set(shownThreadId === null ? [] : [shownThreadId]), [shownThreadId]);
  // Only conversations in sight are read (CHG-0569); a parked stage marks nothing.
  useShownThreadsRead(client, shownThreadIds, !isParked, detail);

  const outpostId = channel.id === null ? null : WorkspaceId.make(channel.id);
  const newQuest = useStartQuest(client, outpostId, onOpenMission);
  const { data: listed } = useServiceQuery(client, listedMissions);
  const hasAttention = inOutpostOf(listed?.missions ?? [], outpostId, "Quest").some((quest) => needsOwner(quest.state));
  const needingCount = needingErrandCountOf(detail?.threads ?? []);
  const channelChrome = useMemo(
    () => (isPanelShown ? void 0 : <SidePanelButton hasAttention={hasAttention} isShown={false} onPress={showPanel} />),
    [hasAttention, isPanelShown, showPanel],
  );

  return (
    <OpenPanes.Provider value={shownThreadIds}>
      <View style={[local.stage, { gap: frame.gap }]}>
        <StageSlot
          kind="channel"
          place={isExpanded && isPanelShown ? "away" : "main"}
          surface={roles.paneSurface}
          width={sideWidth}
        >
          {/* Keyed by the Outpost alone, so what the panel shows never remounts the channel. */}
          <ChannelPane
            channel={channel}
            chrome={channelChrome}
            client={client}
            hasTabs={false}
            key={channel.id ?? "borderlands"}
            onOpenMission={onOpenMission}
            onOpenThread={onOpenErrand}
            tabMemory={tabMemory}
          />
        </StageSlot>
        <StageSlot
          kind="panel"
          place={!isPanelShown ? "away" : isExpanded ? "main" : "side"}
          resizer={
            isPanelShown && !isExpanded ? (
              <EdgeResizer
                clamp={(width) => sideWidthOf({ chosen: width, room })}
                gap={frame.gap}
                label="Resize the panel"
                leastWidth={minPaneWidth}
                onChange={setChosenWidth}
                onRelease={(width) => rememberPaneWidth(sidePanelWidthKey, width)}
                side="start"
                width={sideWidth}
                windowWidth={windowWidth}
              />
            ) : null
          }
          surface={roles.paneSurface}
          width={sideWidth}
        >
          <SidePanel
            isExpanded={isExpanded}
            isStarting={newQuest.isStarting}
            needingCount={needingCount}
            onAddTab={panel.addTab}
            onCloseTab={(name) => panel.closeTab(name, tabs)}
            onHide={hidePanel}
            onNewQuest={() => void newQuest.start()}
            onSelect={setTab}
            onToggleExpand={toggleExpand}
            selected={tab}
            startFailure={newQuest.failure}
            tabs={tabs}
            tabsToAdd={tabsToAddOf(panel.addedTabs, subject)}
          >
            <PanelBody
              client={client}
              errandThreadId={errandThreadId}
              isParked={isParked}
              missionId={missionId}
              onCloseErrand={closeErrand}
              onOpenErrand={onOpenErrand}
              onOpenMission={onOpenMission}
              onOpenThread={onOpenThread}
              onOpenThreadInQuests={openThreadInQuests}
              onShowList={showList}
              outpostId={channel.id}
              tab={tab}
              tabs={tabs}
              topThreadId={topThreadId}
              view={view}
            />
          </SidePanel>
        </StageSlot>
      </View>
    </OpenPanes.Provider>
  );
});

const local = StyleSheet.create({
  stage: { flex: 1, flexDirection: "row" },
});
