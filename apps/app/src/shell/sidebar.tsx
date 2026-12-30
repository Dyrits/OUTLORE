import type { MissionId, ThreadId } from "@outlore/contracts";
import { memo, useState } from "react";
import { type DimensionValue, View } from "react-native";
import { CrestSwitcher } from "../crest";
import type { ServiceClient } from "../foundation/client";
import { useFrameRoles } from "../foundation/frameRoles";
import { NewOutpostModal } from "../outposts/newOutpostModal";
import { useRealmCreation } from "../realmManagement";
import { realmKeyOf, useRealms } from "../realms";
import type { SidebarPage } from "./placeCatalog";
import type { OutpostListing } from "./questTree";
import { useRailStyles } from "./railStyles";
import { RealmSidebar, SidebarUsage } from "./realmSidebar";
import { startOutpostOf } from "./sidebarStartRules";
import { useRealmSidebarData } from "./useRealmSidebarData";
import { useStartQuest } from "./useStartQuest";

/** What the sidebar shows and asks: its callbacks keep one identity, so it skips rendering for another panel's change. */
export type SidebarProps = {
  readonly activeChannelId?: string | null | undefined;
  readonly client: ServiceClient;
  /** The open rail's width, as dragged. */
  readonly width: DimensionValue;
  /** Opens the page that lists all of an Outpost's quests, or the Borderlands' with null. */
  readonly onOpenChannel: (listing: OutpostListing | null) => void;
  /** Opens the Realm's Inbox page (task 24). */
  readonly onOpenInbox: () => void;
  /** Opens the page of the Archive and History (task 26). */
  readonly onOpenArchive: () => void;
  readonly onOpenCompanions: () => void;
  /** Opens the page of all lore. */
  readonly onOpenLore: () => void;
  readonly onOpenMission: (id: MissionId) => void;
  /** Opens the Reserves page: what was used and what is left. */
  readonly onOpenReserves: () => void;
  /** The named page on show, whose row the sidebar fills. */
  readonly openPage?: SidebarPage | null | undefined;
  /** Opens an errand of a quest. */
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  readonly hasLeftDivider?: boolean;
  /** Whether it stands in the frame, and not floating over the content. */
  readonly isDocked?: boolean;
  /** Whether the Workshop (Settings) is the screen shown, which its button shows. */
  readonly isWorkshopOpen: boolean;
  /** Opens the Workshop, or from it goes back to where the owner was before. */
  readonly onWorkshop: () => void;
  /** Opens Quick open, whose search field the sidebar carries. */
  readonly onOpenQuickOpen: () => void;
  /** The open quest, highlighted in the Outposts view. */
  readonly openMission: MissionId | null;
  /** The errand open in the open quest, or null for the quest itself. */
  readonly openThread: ThreadId | null;
};

/** The sidebar's props with each opening action wrapped to put the floating sidebar away as it acts. */
export const withSidebarClosed = (
  props: Omit<SidebarProps, "hasLeftDivider" | "isDocked" | "width">,
  closeSidebar: () => void,
): Omit<SidebarProps, "hasLeftDivider" | "isDocked" | "width"> => {
  const choosing =
    <Args extends unknown[]>(action: (...args: Args) => void) =>
    (...args: Args) => {
      closeSidebar();
      action(...args);
    };
  return {
    ...props,
    onOpenArchive: choosing(props.onOpenArchive),
    onOpenChannel: choosing(props.onOpenChannel),
    onOpenCompanions: choosing(props.onOpenCompanions),
    onOpenInbox: choosing(props.onOpenInbox),
    onOpenLore: choosing(props.onOpenLore),
    onOpenMission: choosing(props.onOpenMission),
    onOpenQuickOpen: choosing(props.onOpenQuickOpen),
    onOpenReserves: choosing(props.onOpenReserves),
    onOpenThread: choosing(props.onOpenThread),
    onWorkshop: choosing(props.onWorkshop),
  };
};

/** The wide Realm sidebar: the named rows, Outposts/Status switch, usage, the Workshop and the Realm in use. */
export const Sidebar = memo(function Sidebar(props: SidebarProps) {
  const { activeRealm } = useRealms();
  // Each Realm gets a sidebar of its own, so no notice or earlier state of one Realm leaks into another.
  return <SidebarOfRealm key={realmKeyOf(activeRealm)} {...props} />;
});

function SidebarOfRealm({
  activeChannelId,
  client,
  hasLeftDivider = false,
  isDocked = false,
  isWorkshopOpen,
  onOpenArchive,
  onOpenChannel,
  onOpenCompanions,
  onOpenInbox,
  onOpenLore,
  onOpenMission,
  onOpenQuickOpen,
  onOpenReserves,
  onOpenThread,
  onWorkshop,
  openMission,
  openPage = null,
  openThread,
  width,
}: SidebarProps) {
  const rail = useRailStyles();
  const frame = useFrameRoles();
  const { open: openRealmCreation } = useRealmCreation();
  const {
    activeRealm,
    failure,
    inboxCount,
    isUnreachable,
    missions,
    outposts,
    pinOutpost,
    realms,
    reorderOutposts,
    switchRealm,
  } = useRealmSidebarData(client, true);
  const [isCreating, setIsCreating] = useState(false);
  const startOutpost = startOutpostOf(missions, outposts, openMission, activeChannelId);
  const quest = useStartQuest(client, startOutpost, onOpenMission);

  return (
    <View style={{ width, zIndex: 1 }}>
      <RealmSidebar
        activeChannelId={activeChannelId}
        activeMissionId={openMission}
        activeThreadId={openThread}
        bottomSlot={
          <CrestSwitcher
            activeRealm={activeRealm}
            onAddRealm={openRealmCreation}
            realms={realms}
            switchRealm={switchRealm}
          />
        }
        client={client}
        frameStyle={[
          rail.sidebarDesktop,
          hasLeftDivider && rail.sidebarLeftDivider,
          isDocked ? frame.sidebar : frame.island,
        ]}
        hostName={activeRealm.hostName}
        inboxCount={inboxCount}
        isStartingQuest={quest.isStarting}
        isUnreachable={isUnreachable}
        isWorkshopOpen={isWorkshopOpen}
        missions={missions}
        notice={quest.failure ?? failure}
        onNewOutpost={() => setIsCreating(true)}
        onOpenArchive={onOpenArchive}
        onOpenBorderlands={() => onOpenChannel(null)}
        onOpenCompanions={onOpenCompanions}
        onOpenErrand={onOpenThread}
        onOpenInbox={onOpenInbox}
        onOpenLore={onOpenLore}
        onOpenOutpost={(outpost) => onOpenChannel({ id: outpost.id, name: outpost.name })}
        onOpenQuest={onOpenMission}
        onOpenQuickOpen={onOpenQuickOpen}
        onOpenReserves={onOpenReserves}
        onOpenWorkshop={onWorkshop}
        // A refused New quest is old news once the owner does something else, whose own refusal must show.
        onPinOutpost={(...args) => {
          quest.dismissFailure();
          pinOutpost(...args);
        }}
        onReorderOutposts={(...args) => {
          quest.dismissFailure();
          reorderOutposts(...args);
        }}
        onStartQuest={quest.start}
        openPage={openPage}
        outposts={outposts}
        realmId={activeRealm.id}
        usageSlot={<SidebarUsage client={client} />}
      />
      {isCreating && (
        <NewOutpostModal
          client={client}
          initial={{ name: "", path: "" }}
          isFolderRequired={false}
          onCancel={() => setIsCreating(false)}
        />
      )}
    </View>
  );
}
