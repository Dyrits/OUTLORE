import { MissionId, type RealmId, WorkspaceId } from "@outlore/contracts";
import type { Dispatch, ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, View } from "react-native";
import { BarClearanceContext } from "../foundation/barClearance";
import type { ServiceClient } from "../foundation/client";
import { useKeyboardHeight } from "../foundation/keyboardHeight";
import { allMissions, listedMissions } from "../foundation/queries";
import { type PhoneHeader, PhoneHeaderSetter } from "../foundation/shellContext";
import { makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { NewOutpostModal } from "../outposts/newOutpostModal";
import { useRealms } from "../realms";
import { listRecentQuestIds } from "./arrangement";
import type { Location, NavigationEvent } from "./location";
import { barBottom, PhoneBar } from "./phoneBar";
import { choiceTitleOf, creationOf, errandChoicesOf, outpostChoicesOf, questChoicesOf } from "./phoneChoices";
import { PhoneChooser } from "./phoneChooser";
import { PhonePanesSheet } from "./phonePanesSheet";
import { PhoneQuickOpen } from "./phoneQuickOpen";
import { recentQuestIdsOf, reopenableQuestIdOf } from "./phoneQuickOpenRules";
import { followRealm, type PhoneBarMemory } from "./phoneRealm";
import {
  type Choice,
  type ChoiceKind,
  type ChoosingTab,
  chosenEventOf,
  emptySelection,
  heldChoiceOf,
  tappedTabOf,
} from "./phoneSelection";
import { barClearanceOf, barCoversOf, chronicleEvent, phoneBackOf, phoneShellOf } from "./phoneShell";
import { placementsOf } from "./questTree";
import { SideMenu } from "./sideMenu";
import { type DetailsToggle, NarrowTopBar } from "./topBar";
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
  const [chooser, setChooser] = useState<ChoiceKind | null>(null);
  const [header, setHeader] = useState<PhoneHeader | null>(null);
  const [isNamingOutpost, setNamingOutpost] = useState(false);
  const [isQuickOpen, setQuickOpen] = useState(false);
  // The sheet closes whenever another screen or the side menu comes on show.
  const { isMenuOpen, listedOutpost, openMission, openThread, place } = location;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the screen or side menu on show is what closes the sheet.
  useEffect(() => setChooser(null), [isMenuOpen, listedOutpost, openMission, openThread, place]);
  const { data: everything } = useServiceQuery(
    client,
    chooser === "outpost" || chooser === "quest" ? allMissions : null,
  );
  const { selection } = memory;
  const detailMissionId = chooser === "errand" && selection.quest !== null ? selection.quest : openMission;
  const { data: questDetail } = useServiceQuery(
    client,
    detailMissionId !== null ? { _tag: "ReadMission", missionId: detailMissionId, threadId: null } : null,
  );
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
  // A quest chosen in another Realm of the host (Quick open) waits for the switch to settle: the Realm's own restored
  // location lands first, and the quest opens in its Realm right after.
  const [pendingQuest, setPendingQuest] = useState<{ missionId: MissionId; realmId: RealmId } | null>(null);
  const lastRealmRef = useRef(activeRealmId);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the location the Realm switch restores is what the quest opens over, so the effect follows it.
  useEffect(() => {
    const isSwitchCommit = lastRealmRef.current !== activeRealmId;
    lastRealmRef.current = activeRealmId;
    if (pendingQuest === null) return;
    if (isSwitchCommit && pendingQuest.realmId !== activeRealmId) {
      setPendingQuest(null);
      return;
    }
    if (isSwitchCommit || pendingQuest.realmId !== activeRealmId) return;
    setPendingQuest(null);
    dispatch({ id: null, missionId: pendingQuest.missionId, type: "thread" });
  }, [activeRealmId, dispatch, location, pendingQuest]);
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
    const recent = reopenableQuestIdOf(recents, openMission);
    if (recent !== null) dispatch({ id: null, missionId: MissionId.make(recent), type: "thread" });
  };
  const choices = useMemo(() => {
    if (chooser === "errand") return errandChoicesOf(questDetail?.threads ?? [], selection);
    if (everything === null) return [];
    const placements = placementsOf(everything.missions, everything.workspaces, activeRealmId);
    return chooser === "outpost" ? outpostChoicesOf(placements, selection) : questChoicesOf(placements, selection);
  }, [activeRealmId, chooser, everything, questDetail, selection]);
  const tapTab = (tab: ChoosingTab) => {
    const result = tappedTabOf(tab, selection, shell.tab);
    if (result.kind === "dismiss") setChooser(null);
    else if (result.kind === "navigate") {
      setChooser(null);
      dispatch(result.event);
    } else setChooser(result.choice);
  };
  const choose = (choice: Choice) => {
    setChooser(null);
    const event = chosenEventOf(choice, selection);
    if (event !== null) dispatch(event);
  };
  const quest = useStartQuest(
    client,
    selection.outpost?.id == null ? null : WorkspaceId.make(selection.outpost.id),
    (missionId) => dispatch({ id: null, missionId, type: "thread" }),
  );
  // The sheet's first row makes an outpost, a quest in the chosen outpost, or an errand of the chosen quest.
  const create = () => {
    if (chooser === "outpost") {
      setChooser(null);
      setNamingOutpost(true);
    } else if (chooser === "quest") void quest.start();
    else if (selection.quest !== null) {
      setChooser(null);
      dispatch({ id: null, missionId: selection.quest, type: "thread" });
      dispatch({ isOpen: true, type: "errandStarter" });
    }
  };
  // The phone's Back goes to the screen before, and leaves the app only from the Chronicle.
  const backRef = useRef({
    chooser,
    closeQuickOpen,
    closeSheet: panes.closeSheet,
    details,
    dispatch,
    isQuickOpen,
    isSheetOpen: panes.isSheetOpen,
    location,
    selection,
    showsDetails,
  });
  backRef.current = {
    chooser,
    closeQuickOpen,
    closeSheet: panes.closeSheet,
    details,
    dispatch,
    isQuickOpen,
    isSheetOpen: panes.isSheetOpen,
    location,
    selection,
    showsDetails,
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      const current = backRef.current;
      const back = phoneBackOf(
        current.location,
        current.showsDetails,
        current.selection.outpost,
        current.chooser !== null,
        current.isQuickOpen || current.isSheetOpen,
      );
      if (back === null) return false;
      if (back.type === "closeChooser") setChooser(null);
      else if (back.type === "closeSheet") {
        if (current.isQuickOpen) current.closeQuickOpen();
        else current.closeSheet();
      } else if (back.type === "closeDetails") current.details?.onToggle();
      else current.dispatch(back);
      return true;
    });
    return () => subscription.remove();
  }, []);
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
                failure={chooser === "quest" ? quest.failure : null}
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
            onOpenQuestInRealm={(missionId, realmId) => setPendingQuest({ missionId, realmId })}
            onPlace={(next) => dispatch({ place: next, type: "place" })}
            onReopenRecent={reopenRecentQuest}
            onStartQuest={() => void quickOpenQuest.start()}
            openMissionId={openMission}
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
