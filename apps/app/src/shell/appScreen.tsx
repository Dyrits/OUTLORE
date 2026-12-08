import type { MissionId, ThreadId } from "@outlore/contracts";
import { memo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ChronicleJumpContext, type ChronicleTarget, ChronicleTargetContext } from "../conversation/chronicleTarget";
import { ChroniclerConversation } from "../conversation/guildmaster";
import type { QuestTabMemory } from "../conversation/questTabMemory";
import { PermissionsScreen } from "../editors/permissions";
import type { ServiceClient } from "../foundation/client";
import { CompanionDockActions, useHasSidebar } from "../foundation/shellContext";
import { LoreScreen } from "../lore/lore";
import { RitualFormScreen } from "../rituals/ritualFormScreen";
import { SettingsScreen } from "../settings/settings";
import type { SettingsSectionId } from "../settings/settingsSections";
import { UsageScreen } from "../usage";
import { ArchiveScreen } from "./archivePage";
import type { ChannelTabMemory } from "./channelPane";
import { ChronicleActivity } from "./chronicleActivity";
import { ColumnHost } from "./columns";
import { HomeScreen } from "./homeScreen";
import { InboxPage } from "./inboxPage";
import type { QuestOrigin } from "./location";
import { NarrowAppScreen } from "./narrowAppScreen";
import type { Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import { useHomeChannel } from "./useHomeChannel";
import type { windowViewOf } from "./windowView";

/** Derived view of the window's active destination, open conversation, and covering layers. */
export type Destination = ReturnType<typeof windowViewOf>;

/** Navigation operations exposed to the selected page, with top-level state kept in App. */
export interface Navigation {
  backFromQuest: () => void;
  /** Closes the Ritual form covering the conversation area, going back to what showed beneath it. */
  closeRitualForm: () => void;
  goTo: (place: Place) => void;
  /** Opens an Outpost's channel; `shouldRevealChannel` says the window pointed at the channel itself (task 07). */
  openChannel: (listing: OutpostListing | null, shouldRevealChannel?: boolean) => void;
  /** Opens a quest; the origin says where its Back returns in a narrow window. */
  openMission: (id: MissionId, origin?: QuestOrigin) => void;
  /** Goes to a quest's parent view: its outpost's channel, or the home screen for a quest in no outpost. */
  openParent: (quest: { workspaceId: string | null; workspaceName: string | null }) => void;
  /** Opens a quest's errand; the origin says where its Back returns in a narrow window. */
  openThread: (missionId: MissionId, threadId: ThreadId, origin?: QuestOrigin) => void;
  selectMission: (id: MissionId | null) => void;
  selectThread: (id: ThreadId | null) => void;
  setErrandStarter: (isOpen: boolean) => void;
  setPermissions: (isOpen: boolean) => void;
  setSettingsSection: (section: SettingsSectionId) => void;
  showDetails: (isOpen: boolean) => void;
}

type TargetSelection =
  | { readonly kind: "mission"; readonly missionId: MissionId; readonly target: ChronicleTarget }
  | { readonly kind: "channel"; readonly outpostId: string | null; readonly target: ChronicleTarget };

/** Exhaustive destination rendering; adding a place requires choosing its screen at compile time. */
export const AppScreen = memo(function AppScreen({
  client,
  navigation,
  view,
}: {
  client: ServiceClient;
  navigation: Navigation;
  view: Destination;
}) {
  const [selection, setSelection] = useState<TargetSelection | null>(null);
  const opened = useRef<TargetSelection | null>(null);
  const openChannelId = view.channel?.id ?? null;
  const isShowingChannel = view.place === "Channel" && view.openMission === null;
  useEffect(() => {
    if (selection === null) return;
    if (selection.kind === "mission") {
      if (view.errandsRequest !== null || (opened.current === selection && view.openMission !== selection.missionId)) {
        opened.current = null;
        setSelection(null);
      } else if (view.openMission === selection.missionId) opened.current = selection;
      return;
    }
    if (opened.current === selection && (!isShowingChannel || openChannelId !== selection.outpostId)) {
      opened.current = null;
      setSelection(null);
    } else if (isShowingChannel && openChannelId === selection.outpostId) {
      opened.current = selection;
    }
  }, [isShowingChannel, openChannelId, selection, view.errandsRequest, view.openMission]);
  const target =
    selection === null
      ? null
      : selection.kind === "mission"
        ? selection.missionId === view.openMission && view.errandsRequest === null
          ? selection.target
          : null
        : isShowingChannel && openChannelId === selection.outpostId
          ? selection.target
          : null;
  const jumpToMissionTarget = useCallback(
    (missionId: MissionId, nextTarget: ChronicleTarget) => {
      setSelection({ kind: "mission", missionId, target: nextTarget });
      // An excerpt jump starts in a channel, so Back returns there like any quest link from it.
      navigation.openMission(missionId, "channel");
    },
    [navigation],
  );
  return (
    <ChronicleJumpContext.Provider value={jumpToMissionTarget}>
      <ChronicleTargetContext.Provider value={target}>
        <AppScreenContent
          client={client}
          navigation={navigation}
          onChannelTarget={(outpostId, nextTarget) =>
            setSelection(nextTarget === null ? null : { kind: "channel", outpostId, target: nextTarget })
          }
          onTarget={(missionId, nextTarget) =>
            setSelection(nextTarget === null ? null : { kind: "mission", missionId, target: nextTarget })
          }
          view={view}
        />
      </ChronicleTargetContext.Provider>
    </ChronicleJumpContext.Provider>
  );
});

function AppScreenContent({
  client,
  navigation,
  view,
  onChannelTarget,
  onTarget,
}: {
  client: ServiceClient;
  navigation: Navigation;
  view: Destination;
  onChannelTarget: (outpostId: string | null, target: ChronicleTarget | null) => void;
  onTarget: (missionId: MissionId, target: ChronicleTarget | null) => void;
}) {
  // The tab the channel's pane showed: the panes remount for each quest, and the channel stays on its tab.
  const channelTab: ChannelTabMemory = useRef(null);
  // Likewise the tab a quest's pane showed: the next quest opens on it, so Errands can be browsed quest by quest.
  const questTab: QuestTabMemory = useRef(null);
  // A narrow window has no sidebar and shows a quest as one conversation at a time; a wide one shows the columns.
  const hasPanes = useHasSidebar();
  // The channel the wide window's Home stands on: the last Outpost this device showed, else the Borderlands (task 09).
  const homeChannel = useHomeChannel(client, hasPanes);
  // A place the side menu opened goes back to the Chronicle; a wide window goes back to Home, which is the columns.
  const leave = () => navigation.goTo(hasPanes ? "Home" : "Chronicle");
  const home = <HomeScreen client={client} onOpen={navigation.openMission} />;
  const chronicle = (
    <ChronicleActivity
      client={client}
      // A Chronicle row that opens a channel points at it, so it shows even when its Outpost was left with it folded.
      onOpenChannel={(outpost) => navigation.openChannel(outpost, true)}
      onOpenMission={(missionId, target) => {
        onTarget(missionId, target);
        navigation.openMission(missionId, "chronicle");
      }}
      onOpenThread={(missionId, threadId, target) => {
        onTarget(missionId, target);
        navigation.openThread(missionId, threadId, "chronicle");
      }}
    />
  );
  const inbox = (
    <InboxPage
      client={client}
      onOpenChannel={(outpost, target) => {
        onChannelTarget(outpost?.id ?? null, target);
        navigation.openChannel(outpost, true);
      }}
      onOpenMission={(missionId, target) => {
        onTarget(missionId, target);
        navigation.openMission(missionId, "chronicle");
      }}
      onOpenThread={(missionId, threadId, target) => {
        onTarget(missionId, target);
        navigation.openThread(missionId, threadId, "chronicle");
      }}
    />
  );
  const screens = {
    Archived: <ArchiveScreen client={client} onOpen={navigation.openMission} />,
    Channel: home,
    Chronicle: chronicle,
    Chronicler: (
      <ChroniclerConversation
        chrome={null}
        client={client}
        onBack={leave}
        onOpenMission={navigation.openMission}
        onOutpost={() => {}}
        outpostPath={null}
        viewing={{ missionId: null, screen: "Chronicler" }}
      />
    ),
    // The phone's first screen is its Chronicle tab (CHG-0761); the wide window's Home is the columns (task 09).
    Home: chronicle,
    Inbox: inbox,
    Lore: <LoreScreen client={client} onBack={leave} threadId={null} title="All lore" />,
    Reserves: <UsageScreen client={client} />,
    Settings: view.isPermissionsOpen ? (
      <PermissionsScreen client={client} onBack={() => navigation.setPermissions(false)} />
    ) : (
      <SettingsScreen
        active={view.settingsSection}
        client={client}
        onBack={leave}
        onPermissions={() => navigation.setPermissions(true)}
        onSection={navigation.setSettingsSection}
      />
    ),
  } satisfies Record<Place, ReactNode>;
  // The Ritual form stands over the conversation area (CHG-0643): it is a screen of the middle panel, not a modal,
  // so it covers both the panes and the screens, and closing it returns to whatever was showing before it.
  const ritualForm =
    view.ritualForm === null ? null : (
      <RitualFormScreen
        client={client}
        onClose={navigation.closeRitualForm}
        onOpened={navigation.openMission}
        target={view.ritualForm}
      />
    );
  const quest =
    view.openMission === null
      ? view.parkedQuest
      : {
          errandOpenCount: view.errandOpenCount,
          errandsRequest: view.errandsRequest,
          openCount: view.openCount,
          openMission: view.openMission,
          openThread: view.openThread,
        };
  const { channel } = view;
  // The channel's identity, so the panes skip rendering while the same channel is listed.
  const channelId = channel?.id;
  const channelName = channel?.name;
  const listedChannel = useMemo(
    () => (channelName === undefined ? undefined : { id: channelId ?? null, name: channelName }),
    [channelId, channelName],
  );
  // The Workshop parks what stands under it; the Ritual form covers the conversation area the same way (CHG-0643).
  // The wide window's Home is the columns, on the last Outpost's channel, else the Borderlands (task 09).
  const isParked = view.place !== "Channel" && view.place !== "Home" && view.openMission === null;
  const isHostHidden = isParked || view.ritualForm !== null;
  const standsOnColumns = quest !== null || channel !== null || view.place === "Home";
  if (standsOnColumns && hasPanes) {
    // One host for the channel alone and for the channel beside a quest, so a quest opening or closing never remounts the
    // channel's column. The Workshop covers the whole content area, and the columns wait beneath it as they were, then
    // come back (CHG-0563).
    return (
      <>
        <View style={isHostHidden ? local.parked : local.fill}>
          <CompanionDockActions.Provider value={null}>
            <ColumnHost
              channelRequest={view.channelRequest}
              client={client}
              errandOpenCount={quest?.errandOpenCount ?? 0}
              errandsRequest={quest?.errandsRequest ?? null}
              isParked={isHostHidden}
              listedChannel={quest === null && channel === null ? homeChannel : listedChannel}
              missionId={quest?.openMission ?? null}
              onOpenErrand={navigation.openThread}
              onOpenMission={navigation.openMission}
              onOpenThread={navigation.selectThread}
              openCount={quest?.openCount ?? 0}
              openThread={quest?.openThread ?? null}
              questsRequest={quest === null ? (channel?.questsRequest ?? null) : null}
              questTabMemory={questTab}
              tabMemory={channelTab}
            />
          </CompanionDockActions.Provider>
        </View>
        {view.ritualForm !== null ? ritualForm : isParked && screens[view.place]}
      </>
    );
  }
  if (!hasPanes) {
    return (
      <NarrowAppScreen
        channelTab={channelTab}
        client={client}
        navigation={navigation}
        ritualForm={ritualForm}
        screens={screens}
        view={view}
      />
    );
  }
  return view.ritualForm !== null ? ritualForm : screens[view.place];
}

const local = StyleSheet.create({
  fill: { flex: 1 },
  // Out of sight and out of the layout, but mounted: the panes keep their folds, shares and drafts for the way back.
  parked: { display: "none" },
});
