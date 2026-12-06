import type { MissionId, ThreadId } from "@outlore/contracts";
import { memo, useState } from "react";
import { type DimensionValue, View } from "react-native";
import { CrestSwitcher } from "../crest";
import type { ServiceClient } from "../foundation/client";
import { useIslandFrame } from "../foundation/islands";
import type { SidebarSide } from "../foundation/sidebarPreferenceRules";
import { NewOutpostModal } from "../outposts/newOutpostModal";
import { useRealmCreation } from "../realmManagement";
import { realmKeyOf, useRealms } from "../realms";
import type { OutpostListing } from "./questTree";
import { useRailStyles } from "./railStyles";
import { RealmSidebar, SidebarUsage } from "./realmSidebar";
import { useRealmSidebarData } from "./useRealmSidebarData";

/** What the sidebar shows and asks: its callbacks keep one identity, so it skips rendering for another panel's change. */
export type SidebarProps = {
  readonly activeChannelId?: string | null | undefined;
  readonly client: ServiceClient;
  /** The open rail's width, as dragged. */
  readonly width: DimensionValue;
  /** Opens the page that lists all of an Outpost's quests, or the Borderlands' with null. */
  readonly onOpenChannel: (listing: OutpostListing | null) => void;
  readonly onOpenChronicle: () => void;
  /** Opens the host's global Chronicler conversation, from the Workshop menu (task 25). */
  readonly onOpenChronicler: () => void;
  /** Opens the Realm's Inbox page (task 24). */
  readonly onOpenInbox: () => void;
  /** Opens the page of the Archive and History, from the bottom bar (task 26). */
  readonly onOpenArchive: () => void;
  /** Opens the page of all lore, which the Workshop's menu carries. */
  readonly onOpenLore: () => void;
  readonly onOpenMission: (id: MissionId) => void;
  /** Opens an errand of a quest. */
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onToggleSidebar?: (() => void) | undefined;
  readonly hasLeftDivider?: boolean;
  /** The window edge the sidebar stands at; the left one while none is given. */
  readonly side?: SidebarSide;
  readonly isInboxSelected?: boolean | undefined;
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
  props: Omit<SidebarProps, "hasLeftDivider" | "width">,
  closeSidebar: () => void,
): Omit<SidebarProps, "hasLeftDivider" | "width"> => {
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
    onOpenChronicle: choosing(props.onOpenChronicle),
    onOpenChronicler: choosing(props.onOpenChronicler),
    onOpenInbox: choosing(props.onOpenInbox),
    onOpenLore: choosing(props.onOpenLore),
    onOpenMission: choosing(props.onOpenMission),
    onOpenQuickOpen: choosing(props.onOpenQuickOpen),
    onOpenThread: choosing(props.onOpenThread),
    onWorkshop: choosing(props.onWorkshop),
  };
};

/** The wide Realm sidebar: Realm & host, search, Inbox, Outposts/Status switch, usage, and the flat bottom bar. */
export const Sidebar = memo(function Sidebar(props: SidebarProps) {
  const { activeRealm } = useRealms();
  // Each Realm gets a sidebar of its own, so no notice or earlier state of one Realm leaks into another.
  return <SidebarOfRealm key={realmKeyOf(activeRealm)} {...props} />;
});

function SidebarOfRealm({
  activeChannelId,
  client,
  hasLeftDivider = false,
  isInboxSelected = false,
  isWorkshopOpen,
  onOpenArchive,
  onOpenChannel,
  onOpenChronicler,
  onOpenInbox,
  onOpenLore,
  onOpenMission,
  onOpenQuickOpen,
  onOpenThread,
  onToggleSidebar,
  onWorkshop,
  openMission,
  openThread,
  side = "left",
  width,
}: SidebarProps) {
  const rail = useRailStyles();
  const islands = useIslandFrame();
  const { open: openRealmCreation } = useRealmCreation();
  const {
    activeRealm,
    failure,
    hasChroniclerAttention,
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
        crest={activeRealm.crest}
        frameStyle={[rail.sidebarDesktop, hasLeftDivider && rail.sidebarLeftDivider, islands?.island]}
        hasChroniclerAttention={hasChroniclerAttention}
        hostName={activeRealm.hostName}
        inboxCount={inboxCount}
        isInboxSelected={isInboxSelected}
        isUnreachable={isUnreachable}
        isWorkshopOpen={isWorkshopOpen}
        missions={missions}
        notice={failure}
        onNewOutpost={() => setIsCreating(true)}
        onOpenArchive={onOpenArchive}
        onOpenBorderlands={() => onOpenChannel(null)}
        onOpenChronicler={onOpenChronicler}
        onOpenErrand={onOpenThread}
        onOpenInbox={onOpenInbox}
        onOpenLore={onOpenLore}
        onOpenOutpost={(outpost) => onOpenChannel({ id: outpost.id, name: outpost.name })}
        onOpenQuest={onOpenMission}
        onOpenQuickOpen={onOpenQuickOpen}
        onOpenWorkshop={onWorkshop}
        onPinOutpost={pinOutpost}
        onReorderOutposts={reorderOutposts}
        onToggleSidebar={onToggleSidebar}
        outposts={outposts}
        realmId={activeRealm.id}
        realmName={activeRealm.name}
        side={side}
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
