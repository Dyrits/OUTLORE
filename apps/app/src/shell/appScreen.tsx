import type { MissionId, ThreadId } from "@outlore/contracts";
import { memo, type ReactNode, useCallback, useMemo, useRef } from "react";
import { ChronicleJumpContext, type ChronicleTarget, ChronicleTargetContext } from "../conversation/chronicleTarget";
import { PermissionsScreen } from "../editors/permissions";
import type { ServiceClient } from "../foundation/client";
import { CompanionDockActions, useHasSidebar } from "../foundation/shellContext";
import { LoreScreen } from "../lore/lore";
import { RitualFormScreen } from "../rituals/ritualFormScreen";
import { CompanionsScreen } from "../settings/companionsScreen";
import { SettingsScreen } from "../settings/settings";
import { initialSettingsSection, type SettingsSectionId } from "../settings/settingsSections";
import { UsageScreen } from "../usage";
import { type ArchiveMemory, ArchiveScreen } from "./archivePage";
import type { ChannelTabMemory } from "./channelPane";
import { ChronicleActivity } from "./chronicleActivity";
import { HomeScreen } from "./homeScreen";
import { InboxPage } from "./inboxPage";
import type { InboxOpeners } from "./inboxRules";
import type { QuestOrigin } from "./location";
import { NarrowAppScreen } from "./narrowAppScreen";
import { ParkedLayer } from "./parkedLayer";
import { usePhoneTabScreens } from "./phoneTabScreens";
import { PhoneWorkshop } from "./phoneWorkshop";
import type { Place } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import { Stage } from "./stage";
import { useChronicleJump } from "./useChronicleJump";
import { useCompanionsPlace } from "./useCompanionsPlace";
import { useHomeChannel } from "./useHomeChannel";
import { wideLayersOf } from "./windowLayers";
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
  const { setJump, target } = useChronicleJump(view);
  const jumpToMissionTarget = useCallback(
    (missionId: MissionId, nextTarget: ChronicleTarget) => {
      setJump({ kind: "mission", missionId, target: nextTarget });
      // An excerpt jump starts in a channel, so Back returns there like any quest link from it.
      navigation.openMission(missionId, "channel");
    },
    [navigation, setJump],
  );
  return (
    <ChronicleJumpContext.Provider value={jumpToMissionTarget}>
      <ChronicleTargetContext.Provider value={target}>
        <AppScreenContent
          client={client}
          navigation={navigation}
          onChannelTarget={(outpostId, nextTarget) =>
            setJump(nextTarget === null ? null : { kind: "channel", outpostId, target: nextTarget })
          }
          onTarget={(missionId, nextTarget) =>
            setJump(nextTarget === null ? null : { kind: "mission", missionId, target: nextTarget })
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
  const archiveMemory: ArchiveMemory = useRef({ search: "", tab: "Archived" });
  // A narrow window has no sidebar and shows a quest as one conversation at a time; a wide one shows the stage.
  const isWide = useHasSidebar();
  useCompanionsPlace(isWide, view.place, view.settingsSection, view.openMission !== null, navigation);
  // The channel the wide window's Home stands on: the last Outpost this device showed, else the Borderlands (task 09).
  const homeChannel = useHomeChannel(client, isWide);
  // The phone's Workshop and Lore come from its More tab; a wide window goes back to Home, which is the stage.
  const leave = () => navigation.goTo(isWide ? "Home" : "More");
  const home = <HomeScreen client={client} onOpen={navigation.openMission} />;
  const chronicle = (
    <ChronicleActivity
      client={client}
      // A Chronicle row that opens a channel points at it, so the channel shows even under an expanded panel.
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
  const inboxOpeners: InboxOpeners = {
    onOpenChannel: (outpost, target) => {
      onChannelTarget(outpost?.id ?? null, target);
      navigation.openChannel(outpost, true);
    },
    onOpenMission: (missionId, target) => {
      onTarget(missionId, target);
      navigation.openMission(missionId, "chronicle");
    },
    onOpenThread: (missionId, threadId, target) => {
      onTarget(missionId, target);
      navigation.openThread(missionId, threadId, "chronicle");
    },
  };
  const phoneTabs = usePhoneTabScreens(client, navigation, inboxOpeners);
  // On a phone the Inbox is the first tab, and stands where the Chronicle and Home are asked for.
  const inbox = isWide ? <InboxPage client={client} {...inboxOpeners} /> : phoneTabs.inbox;
  const screens = {
    Archived: (
      <ArchiveScreen
        client={client}
        memory={archiveMemory}
        onOpen={(missionId) => navigation.openMission(missionId, "archive")}
      />
    ),
    Channel: home,
    Chronicle: isWide ? chronicle : inbox,
    Companions: view.isPermissionsOpen ? (
      <PermissionsScreen client={client} onBack={() => navigation.setPermissions(false)} />
    ) : (
      <CompanionsScreen client={client} onPermissions={() => navigation.setPermissions(true)} />
    ),
    // The phone's first screen is its Inbox tab; the wide window's Home is the stage (task 09).
    Home: isWide ? chronicle : inbox,
    Inbox: inbox,
    Lore: <LoreScreen client={client} onBack={leave} threadId={null} title="All lore" />,
    More: phoneTabs.more,
    Outposts: phoneTabs.outposts,
    Quests: phoneTabs.quests,
    Reserves: <UsageScreen client={client} />,
    Settings: view.isPermissionsOpen ? (
      <PermissionsScreen client={client} onBack={() => navigation.setPermissions(false)} />
    ) : !isWide && view.settingsSection === null ? (
      <PhoneWorkshop client={client} onChoose={navigation.setSettingsSection} />
    ) : (
      <SettingsScreen
        active={view.settingsSection ?? initialSettingsSection}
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
  const { channel, quest } = view;
  // The channel's identity, so the panes skip rendering while the same channel is listed.
  const channelId = channel?.id;
  const channelName = channel?.name;
  const listedChannel = useMemo(
    () => (channelName === undefined ? undefined : { id: channelId ?? null, name: channelName }),
    [channelId, channelName],
  );
  if (!isWide) {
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
  const layers = wideLayersOf(view);
  const cover = layers.cover === null ? null : layers.cover === "RitualForm" ? ritualForm : screens[layers.cover];
  if (layers.stage === null) return cover;
  // One stage for the channel alone and for a quest, so a quest opening or closing never remounts the channel.
  return (
    <>
      <ParkedLayer isShown={layers.stage.isShown}>
        <CompanionDockActions.Provider value={null}>
          <Stage
            channelRequest={view.channelRequest}
            client={client}
            errandOpenCount={quest?.errandOpenCount ?? 0}
            isParked={!layers.stage.isShown}
            listedChannel={quest === null && channel === null ? homeChannel : listedChannel}
            missionId={quest?.openMission ?? null}
            onOpenChannel={navigation.openChannel}
            onOpenErrand={navigation.openThread}
            onOpenMission={navigation.openMission}
            onOpenThread={navigation.selectThread}
            openCount={quest?.openCount ?? 0}
            openThread={quest?.openThread ?? null}
            tabMemory={channelTab}
          />
        </CompanionDockActions.Provider>
      </ParkedLayer>
      {cover}
    </>
  );
}
