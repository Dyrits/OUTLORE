import { MissionId } from "@outlore/contracts";
import type { Dispatch, ReactNode } from "react";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { BarClearanceContext } from "../foundation/barClearance";
import type { ServiceClient } from "../foundation/client";
import { useKeyboardHeight } from "../foundation/keyboardHeight";
import { listedMissions } from "../foundation/queries";
import { type PhoneHeader, PhoneHeaderSetter } from "../foundation/shellContext";
import { makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { NewOutpostModal } from "../outposts/newOutpostModal";
import { useRealms } from "../realms";
import { listRecentQuestIds } from "./arrangement";
import type { Location, NavigationEvent } from "./location";
import { barBottom, PhoneBar } from "./phoneBar";
import { choiceTitleOf, creationOf } from "./phoneChoices";
import { PhoneChooser } from "./phoneChooser";
import { PhonePanesSheet } from "./phonePanesSheet";
import { PhoneQuickOpen } from "./phoneQuickOpen";
import { recentQuestIdsOf, reopenableQuestIdOf } from "./phoneQuickOpenRules";
import { followRealm, type PhoneBarMemory } from "./phoneRealm";
import { emptySelection, heldChoiceOf } from "./phoneSelection";
import { barClearanceOf, barCoversOf, chronicleEvent, phoneShellOf } from "./phoneShell";
import { SideMenu } from "./sideMenu";
import { type DetailsToggle, NarrowTopBar } from "./topBar";
import { usePendingRealmQuest } from "./usePendingRealmQuest";
import { usePhoneBack } from "./usePhoneBack";
import { usePhoneChooser } from "./usePhoneChooser";
import { usePhonePanes } from "./usePhonePanes";
import { useStartQuest } from "./useStartQuest";

/**
 * The phone's frame (CHG-0773): a top bar over the content, and the floating bar of tabs over it all. The bar grows as
 * the owner chooses: the Chronicle and Outposts tabs, then Quests once an outpost is chosen and Errands once a quest is. A
 * choice lands in that one's chat, whose composer sits above the bar; a tab is tapped to show its choice and held to
 * change it. The side menu holds the Realm's search, Needs you, Running, the Pins and the Outposts, and at its foot
 * the Crests and the Workshop (realm-workspaces). The quest panel and the side menu take
 * the content's place or lie over it while the open conversation stays mounted, so it and its draft are kept.
 */
export function NarrowShell({
  children,
  client,
  details,
  dispatch,
  hasBackdrop = false,
  location,
  panelColumn,
  showsDetails,
}: {
  children: ReactNode;
  client: ServiceClient;
  details: DetailsToggle | null;
  dispatch: Dispatch<NavigationEvent>;
  /** Whether a Custom theme backdrop is drawn behind the page on web, keeping the narrow shell's ground clear. */
  hasBackdrop?: boolean;
  location: Location;
  /** The quest panel, shown in the content's place while it is open. */
  panelColumn: ReactNode;
  showsDetails: boolean;
}) {
  const local = useLocalStyles();
  const shell = phoneShellOf(location, showsDetails);
  const isKeyboardOpen = useKeyboardHeight() > 0;
  const isBarShown = shell.hasBar && !isKeyboardOpen;
  const clearance = barClearanceOf(barBottom);
  const { activeRealm, activeRealmId, isUnreachable } = useRealms();
  // The outpost, quest and errand the bar holds follow the screen on show, and stay while another screen shows.
  const { data: listed } = useServiceQuery(client, listedMissions);
  const [memory, setMemory] = useState<PhoneBarMemory>(() => ({ realmId: activeRealmId, selection: emptySelection }));
  const [header, setHeader] = useState<PhoneHeader | null>(null);
  const [isNamingOutpost, setNamingOutpost] = useState(false);
  const [isQuickOpen, setQuickOpen] = useState(false);
  const { selection } = memory;
  const { chooser, choose, choices, create, questDetail, questFailure, setChooser, tapTab } = usePhoneChooser({
    client,
    dispatch,
    location,
    onNameOutpost: () => setNamingOutpost(true),
    realmId: activeRealmId,
    selection,
    shellTab: shell.tab,
  });
  const panes = usePhonePanes({ dispatch, hostKey: activeRealm.hostId, location, questDetail });
  const step = followRealm(memory, {
    activeRealmId,
    listed,
    location,
    questDetail: questDetail === null ? null : { missionId: questDetail.mission.id, threads: questDetail.threads },
  });
  if (step.memory !== memory) setMemory(step.memory);
  const { shouldCloseLocation } = step;
  // A switch of Realm closes the previous Realm's screen, as a switch of host does.
  useEffect(() => {
    if (shouldCloseLocation) dispatch({ type: "host" });
  }, [dispatch, shouldCloseLocation]);
  const openInRealm = usePendingRealmQuest(activeRealmId, location, (missionId) =>
    dispatch({ id: null, missionId, type: "thread" }),
  );
  // Quick open is away by the time the host answers a quest start, so it comes back to show a refusal.
  const quickOpenQuest = useStartQuest(
    client,
    null,
    (missionId) => dispatch({ id: null, missionId, type: "thread" }),
    () => setQuickOpen(true),
  );
  const closeQuickOpen = () => {
    setQuickOpen(false);
    quickOpenQuest.dismissFailure();
  };
  // The Outposts chooser stands above the bar, so whatever hides the bar is closed first.
  const openOutpostChooser = () => {
    for (const cover of barCoversOf(location, details?.isOpen === true)) {
      if (cover.type === "closeDetails") details?.onToggle();
      else dispatch(cover);
    }
    setChooser("outpost");
  };
  // The phone's form of reopening the last closed pane is the quest this device opened most recently.
  const reopenRecentQuest = () => {
    const recents = recentQuestIdsOf(listRecentQuestIds(activeRealm.hostId), listed?.missions ?? [], activeRealmId);
    const recent = reopenableQuestIdOf(recents, location.openMission);
    if (recent !== null) dispatch({ id: null, missionId: MissionId.make(recent), type: "thread" });
  };
  // The phone's Back goes to the screen before, and leaves the app only from the Chronicle.
  usePhoneBack({
    chooser,
    closeQuickOpen,
    closeSheet: panes.closeSheet,
    details,
    dispatch,
    isQuickOpen,
    isSheetOpen: panes.isSheetOpen,
    location,
    selection,
    setChooser,
    showsDetails,
  });
  return (
    <PhoneHeaderSetter.Provider value={setHeader}>
      <BarClearanceContext.Provider value={isBarShown && !shell.isClearOfBar ? clearance : 0}>
        <View style={hasBackdrop ? local.narrowClear : local.narrow}>
          <NarrowTopBar
            details={
              location.ritualForm === null && !location.isErrandStarterOpen && location.openThread === null
                ? details
                : null
            }
            header={showsDetails || location.isErrandStarterOpen ? null : header}
            isMenuOpen={location.isMenuOpen}
            isRealmUnreachable={isUnreachable}
            onMenu={() => {
              if (!location.isMenuOpen) setChooser(null);
              dispatch({ isOpen: !location.isMenuOpen, type: "menu" });
            }}
            realmCrest={activeRealm.crest}
            title={shell.title}
          />
          <View style={local.body}>
            <View
              style={[
                local.content,
                showsDetails && local.hidden,
                shell.isClearOfBar && isBarShown && { paddingBottom: clearance },
              ]}
            >
              {children}
            </View>
            {showsDetails && panelColumn}
            {isBarShown && (
              <PhoneBar
                client={client}
                onChronicle={() => {
                  setChooser(null);
                  dispatch(chronicleEvent);
                }}
                onHold={(tab) => setChooser(heldChoiceOf(tab, selection))}
                onTap={tapTab}
                selection={selection}
                tab={shell.tab}
              />
            )}
            {isBarShown && chooser !== null && (
              <PhoneChooser
                choices={choices}
                creation={creationOf(chooser, selection, questDetail?.mission.title ?? null)}
                failure={questFailure}
                onChoose={choose}
                onClose={() => setChooser(null)}
                onCreate={create}
                title={choiceTitleOf(chooser, selection, questDetail?.mission.title ?? null)}
              />
            )}
            {isBarShown && panes.isSheetOpen && panes.sheetTitle !== null && (
              <PhonePanesSheet
                onChoose={panes.openPane}
                onClose={panes.closeSheet}
                questTitle={panes.sheetTitle}
                rows={panes.sheetRows}
              />
            )}
          </View>
          {isNamingOutpost && (
            <NewOutpostModal
              client={client}
              initial={{ name: "", path: "" }}
              isFolderRequired={false}
              onCancel={() => setNamingOutpost(false)}
            />
          )}
          <SideMenu
            client={client}
            isOpen={location.isMenuOpen}
            onClose={() => dispatch({ isOpen: false, type: "menu" })}
            onOpen={(next) => dispatch({ place: next, type: "place" })}
            onOpenChannel={(listing) => dispatch({ listing, type: "channel" })}
            onOpenMission={(missionId) => dispatch({ id: null, missionId, type: "thread" })}
            onOpenQuickOpen={() => setQuickOpen(true)}
            onOpenThread={(missionId, threadId) => dispatch({ id: threadId, missionId, type: "thread" })}
          />
          <PhoneQuickOpen
            client={client}
            failure={quickOpenQuest.failure}
            isOpen={isQuickOpen}
            onClose={closeQuickOpen}
            onOpenChannel={(listing) => dispatch({ listing, type: "channel" })}
            onOpenMission={(missionId) => dispatch({ id: null, missionId, type: "thread" })}
            onOpenOutpostChooser={openOutpostChooser}
            onOpenQuestInRealm={openInRealm}
            onPlace={(next) => dispatch({ place: next, type: "place" })}
            onReopenRecent={reopenRecentQuest}
            onStartQuest={() => void quickOpenQuest.start()}
            openMissionId={location.openMission}
          />
        </View>
      </BarClearanceContext.Provider>
    </PhoneHeaderSetter.Provider>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  body: { flex: 1 },
  content: { flex: 1 },
  hidden: { display: "none" },
  narrow: { backgroundColor: colors.page, flex: 1 },
  narrowClear: { flex: 1 },
}));
