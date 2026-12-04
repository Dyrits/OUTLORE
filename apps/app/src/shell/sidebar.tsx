import type { MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { memo, useState } from "react";
import { type DimensionValue, View } from "react-native";
import { CrestSwitcher } from "../crest";
import type { ServiceClient } from "../foundation/client";
import { useIslandFrame } from "../foundation/islands";
import type { SidebarSide } from "../foundation/sidebarPreferenceRules";
import { NewOutpostModal } from "../outposts/newOutpostModal";
import { useRealmCreation } from "../realmManagement";
import { realmKeyOf, useOpenInStartingRealm, useRealms, useStartEmptyQuest } from "../realms";
import { newRitualButtonTargetOf } from "../rituals/newRitualButton";
import { useRitualFormNavigation } from "../rituals/ritualFormNavigation";
import type { OutpostListing } from "./questTree";
import { useRailStyles } from "./railStyles";
import { openActivityRow, pinPanesOf, RealmSidebar, SidebarUsage } from "./realmSidebar";
import { useRealmSidebarData } from "./useRealmSidebarData";

/** What the sidebar shows and asks: its callbacks keep one identity, so it skips rendering for another panel's change. */
export type SidebarProps = {
  client: ServiceClient;
  /** The open rail's width, as dragged. */
  width: DimensionValue;
  /** Opens the page that lists all of an Outpost's quests, or the Borderlands' with null. */
  onOpenChannel: (listing: OutpostListing | null) => void;
  onOpenChronicle: () => void;
  /** Opens the page of the Archive, which the Workshop's menu carries. */
  onOpenArchive: () => void;
  /** Opens the page of all lore, which the Workshop's menu carries. */
  onOpenLore: () => void;
  onOpenMission: (id: MissionId) => void;
  /** Opens an errand of a quest. */
  onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  hasLeftDivider?: boolean;
  /** The window edge the sidebar stands at, away from which its flyouts open; the left one while none is given. */
  side?: SidebarSide;
  /** Whether the Workshop (Settings) is the screen shown, which its button shows. */
  isWorkshopOpen: boolean;
  /** Opens the Workshop, or from it goes back to where the owner was before. */
  onWorkshop: () => void;
  /** Opens Quick open, whose search field the sidebar carries. */
  onOpenQuickOpen: () => void;
  openMission: MissionId | null;
  /** The errand open in the open quest, or null for the quest itself. */
  openThread: ThreadId | null;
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
    onOpenLore: choosing(props.onOpenLore),
    onOpenMission: choosing(props.onOpenMission),
    onOpenQuickOpen: choosing(props.onOpenQuickOpen),
    onOpenThread: choosing(props.onOpenThread),
    onWorkshop: choosing(props.onWorkshop),
  };
};

/** The Realm's sidebar: what needs the owner and what runs, the Pins, the Outposts line, the usage, and at the foot the Crests and the Workshop. */
export const Sidebar = memo(function Sidebar(props: SidebarProps) {
  const { activeRealm } = useRealms();
  // Each Realm gets a sidebar of its own, so no flyout, notice or earlier answer of one Realm is drawn under another.
  return <SidebarOfRealm key={realmKeyOf(activeRealm)} {...props} />;
});

function SidebarOfRealm({
  client,
  hasLeftDivider = false,
  isWorkshopOpen,
  onOpenArchive,
  onOpenChannel,
  onOpenChronicle,
  onOpenLore,
  onOpenMission,
  onOpenQuickOpen,
  onOpenThread,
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
    activity,
    chronicleAttentionCount,
    failure,
    isUnreachable,
    missions,
    outposts,
    pinOutpost,
    realms,
    switchRealm,
    tryRequest,
    unpinQuest,
  } = useRealmSidebarData(client, true);
  const startEmptyQuest = useStartEmptyQuest(client);
  const openInStartingRealm = useOpenInStartingRealm();
  const { open: openRitualForm } = useRitualFormNavigation();
  const [isCreating, setIsCreating] = useState(false);
  const startQuest = (outpostId: WorkspaceId | null) => {
    const creation = startEmptyQuest(outpostId);
    tryRequest(openInStartingRealm(creation, (started) => onOpenMission(started.missionId)));
  };
  return (
    // Above the panes drawn after it, so a flyout shows over them; the handle and the resizer on its edge stay above.
    <View style={{ width, zIndex: 1 }}>
      <RealmSidebar
        activity={activity}
        bottomSlot={
          <CrestSwitcher
            activeRealm={activeRealm}
            onAddRealm={openRealmCreation}
            realms={realms}
            switchRealm={switchRealm}
          />
        }
        chronicleAttentionCount={chronicleAttentionCount}
        crest={activeRealm.crest}
        frameStyle={[rail.sidebarDesktop, hasLeftDivider && rail.sidebarLeftDivider, islands?.island]}
        hostName={activeRealm.hostName}
        isUnreachable={isUnreachable}
        isWorkshopOpen={isWorkshopOpen}
        missions={missions}
        notice={failure}
        onNewOutpost={() => setIsCreating(true)}
        onNewQuestInBorderlands={() => startQuest(null)}
        onNewQuestInOutpost={startQuest}
        onNewRitualInOutpost={(outpostId) => {
          const target = newRitualButtonTargetOf({ isTouch: false, outpostId, workspaces: outposts });
          if (target !== null) openRitualForm(target);
        }}
        onOpenArchive={onOpenArchive}
        onOpenBorderlands={() => onOpenChannel(null)}
        onOpenChannel={(outpostId) => {
          const outpost = outposts.find((candidate) => candidate.id === outpostId);
          if (outpost !== undefined) onOpenChannel({ id: outpost.id, name: outpost.name });
        }}
        onOpenChronicle={onOpenChronicle}
        onOpenLore={onOpenLore}
        onOpenMission={onOpenMission}
        onOpenQuickOpen={onOpenQuickOpen}
        onOpenRow={(row) => openActivityRow(row, { onOpenMission, onOpenThread })}
        onOpenWorkshop={onWorkshop}
        onPinOutpost={pinOutpost}
        onUnpinQuest={unpinQuest}
        outposts={outposts}
        pinPanes={pinPanesOf(client, activeRealm.hostId)}
        realmName={activeRealm.name}
        selectedMissionId={openMission}
        selectedThreadId={openThread}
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
