import type { MissionId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { memo, useState } from "react";
import { type DimensionValue, View } from "react-native";
import { CrestPill, crestKeyOf, crestPillRealmsOf, realmCardOfKey, useCrestPillStyle } from "../crest";
import { messageOf, type ServiceClient } from "../foundation/client";
import { useIslandFrame } from "../foundation/islands";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { NewOutpostModal } from "../outposts/newOutpostModal";
import { useRealmCreation } from "../realmManagement";
import { realmKeyOf, useEmptyQuestRequest, useOpenInStartingRealm, useRealmListing, useRealms } from "../realms";
import { useRitualFormNavigation } from "../rituals/ritualFormNavigation";
import { unreadCountOf } from "./chronicleFeed";
import type { OutpostListing } from "./questTree";
import { useRailStyles } from "./railStyles";
import { RealmSidebar } from "./realmSidebar";
import { emptyActivity, openActivityRow } from "./realmSidebar/activityRules";
import { pinOutpostRequestOf, pinPanesOf } from "./realmSidebar/outpostPinRules";
import { SidebarUsage } from "./realmSidebar/sidebarUsage";

export type { Place } from "./placeCatalog";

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
  /** Whether the Workshop (Settings) is the screen shown, which its button shows. */
  isWorkshopOpen: boolean;
  /** Opens the Workshop, or from it goes back to where the owner was before. */
  onWorkshop: () => void;
  /** Opens Quick open, whose search field the sidebar carries. */
  onOpenQuickOpen?: () => void;
  openMission: MissionId | null;
  /** The errand open in the open quest, or null for the quest itself. */
  openThread: ThreadId | null;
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
  width,
}: SidebarProps) {
  const rail = useRailStyles();
  const islands = useIslandFrame();
  const crestPillStyle = useCrestPillStyle();
  const { activeRealm, activeRealmId, isUnreachable, realms, switchRealm } = useRealms();
  const { open: openRealmCreation } = useRealmCreation();
  const { data } = useRealmListing(client, listedMissions);
  const { data: activity } = useServiceQuery(client, { _tag: "ReadRealmActivity", realmId: activeRealmId });
  const { data: chronicle } = useServiceQuery(client, { _tag: "ReadChronicle", realmId: activeRealmId });
  const emptyQuestRequest = useEmptyQuestRequest();
  const openInStartingRealm = useOpenInStartingRealm();
  const { open: openRitualForm } = useRitualFormNavigation();
  const [isCreating, setIsCreating] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const outposts = data?.workspaces ?? [];
  // A refusal of a start or a pin shows above the Crests, where the owner's eye is.
  const tryRequest = (request: Promise<unknown>) => {
    setFailure(null);
    request.catch((reason) => setFailure(messageOf(reason)));
  };
  const startQuest = (outpostId: WorkspaceId | null) => {
    const creation = client.request(emptyQuestRequest(outpostId));
    tryRequest(openInStartingRealm(creation, (started) => onOpenMission(started.missionId)));
  };
  return (
    <View style={{ width }}>
      <RealmSidebar
        activity={activity ?? emptyActivity}
        bottomSlot={
          <CrestPill
            activeKey={crestKeyOf(activeRealm)}
            onAddRealm={openRealmCreation}
            onSelectRealm={(key) => {
              const target = realmCardOfKey(realms, key);
              if (target !== null) switchRealm(target);
            }}
            realms={crestPillRealmsOf(realms)}
            style={crestPillStyle}
          />
        }
        chronicleAttentionCount={unreadCountOf(chronicle ?? [])}
        crest={activeRealm.crest}
        frameStyle={[rail.sidebarDesktop, hasLeftDivider && rail.sidebarLeftDivider, islands?.island]}
        hostName={activeRealm.hostName}
        isUnreachable={isUnreachable}
        isWorkshopOpen={isWorkshopOpen}
        missions={data?.missions ?? []}
        notice={failure}
        onNewOutpost={() => setIsCreating(true)}
        onNewQuestInBorderlands={() => startQuest(null)}
        onNewQuestInOutpost={startQuest}
        onNewRitualInOutpost={(outpostId) =>
          openRitualForm({
            kind: "create",
            originMissionId: null,
            outpostPath: outposts.find((outpost) => outpost.id === outpostId)?.path ?? null,
          })
        }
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
        onPinOutpost={(outpostId, isPinned) => tryRequest(client.request(pinOutpostRequestOf(outpostId, isPinned)))}
        onUnpinQuest={(missionId) => tryRequest(client.request({ _tag: "PinQuest", isPinned: false, missionId }))}
        outposts={outposts}
        pinPanes={pinPanesOf(client, activeRealm.hostId)}
        realmName={activeRealm.name}
        selectedMissionId={openMission}
        selectedThreadId={openThread}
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
