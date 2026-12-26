import type { Dispatch, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useKeyboardHeight } from "../foundation/keyboardHeight";
import { listedMissions } from "../foundation/queries";
import { type PhoneHeader, PhoneHeaderSetter, PhoneSearchContext } from "../foundation/shellContext";
import { makeThemedStyles } from "../foundation/theme";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useRealms } from "../realms";
import { type Location, type NavigationEvent, showQuestItself } from "./location";
import { PhoneNewQuestSheet } from "./phoneNewQuestSheet";
import { PhoneQuickOpen } from "./phoneQuickOpen";
import { followRealm } from "./phoneRealm";
import { phoneShellOf } from "./phoneShell";
import { PhoneTabBar } from "./phoneTabBar";
import { type DetailsToggle, NarrowTopBar } from "./topBar";
import { usePendingRealmQuest } from "./usePendingRealmQuest";
import { usePhoneBack } from "./usePhoneBack";
import { usePhoneViews } from "./usePhoneViews";
import { useStartQuest } from "./useStartQuest";

/**
 * The phone's frame: the content, under a top bar on every screen but a tab's first one, over the four tabs (Inbox,
 * Outposts, Quests and More). The quest panel takes the content's place while the open conversation stays mounted, so
 * it and its draft are kept.
 */
export function NarrowShell({
  children,
  client,
  details,
  dispatch,
  location,
  panelColumn,
  showsDetails,
}: {
  children: ReactNode;
  client: ServiceClient;
  details: DetailsToggle | null;
  dispatch: Dispatch<NavigationEvent>;
  location: Location;
  /** The quest panel, shown in the content's place while it is open. */
  panelColumn: ReactNode;
  showsDetails: boolean;
}) {
  const local = useLocalStyles();
  const shell = phoneShellOf(location, showsDetails);
  const isKeyboardOpen = useKeyboardHeight() > 0;
  const { activeRealm, activeRealmId } = useRealms();
  const { data: listed } = useServiceQuery(client, listedMissions);
  const { data: questDetail } = useServiceQuery(
    client,
    location.openMission === null ? null : { _tag: "ReadMission", missionId: location.openMission, threadId: null },
  );
  const [header, setHeader] = useState<PhoneHeader | null>(null);
  const [isQuickOpen, setQuickOpen] = useState(false);
  const [isPickingOutpost, setPickingOutpost] = useState(false);
  usePhoneViews({
    dispatch,
    hostKey: activeRealm.hostId,
    location,
    missions: listed?.missions ?? null,
    questDetail,
    realmId: `${activeRealmId}`,
  });
  // A switch of Realm closes the previous Realm's screen, as a switch of host does.
  const checkedRealm = useRef(activeRealmId);
  useEffect(() => {
    const step = followRealm(checkedRealm.current, { activeRealmId, listed, location });
    checkedRealm.current = step.realmId;
    if (step.shouldCloseLocation) dispatch({ type: "host" });
  }, [activeRealmId, dispatch, listed, location]);
  const openQuest = (missionId: Parameters<typeof showQuestItself>[0]) => dispatch(showQuestItself(missionId));
  const openInRealm = usePendingRealmQuest(activeRealmId, location, openQuest);
  // Quick open is away by the time the host answers a quest start, so it comes back to show a refusal.
  const quickOpenQuest = useStartQuest(client, null, openQuest, () => setQuickOpen(true));
  const closeQuickOpen = () => {
    setQuickOpen(false);
    quickOpenQuest.dismissFailure();
  };
  // The phone's Back goes to the screen before, and leaves the app only from the Inbox.
  const openMission = listed?.missions.find((mission) => mission.id === location.openMission) ?? null;
  const goBack = usePhoneBack({
    closeQuickOpen,
    details,
    dispatch,
    isQuickOpen,
    location,
    outpost: openMission === null ? null : { id: openMission.workspaceId, name: openMission.workspaceName },
    showsDetails,
  });
  return (
    <PhoneHeaderSetter.Provider value={setHeader}>
      <PhoneSearchContext.Provider value={() => setQuickOpen(true)}>
        <View style={local.narrow}>
          {!shell.isRoot && !showsDetails && (
            <NarrowTopBar header={location.isErrandStarterOpen ? null : header} onBack={goBack} title={shell.title} />
          )}
          <View role="main" style={local.body}>
            <View style={[local.body, showsDetails && local.hidden]}>{children}</View>
            {showsDetails && panelColumn}
          </View>
          {shell.hasBar && !isKeyboardOpen && (
            <PhoneTabBar client={client} onSelect={(place) => dispatch({ place, type: "place" })} tab={shell.tab} />
          )}
          {isPickingOutpost && (
            <PhoneNewQuestSheet client={client} onClose={() => setPickingOutpost(false)} onOpen={openQuest} />
          )}
          <PhoneQuickOpen
            client={client}
            failure={quickOpenQuest.failure}
            isOpen={isQuickOpen}
            onClose={closeQuickOpen}
            onOpenChannel={(listing) => dispatch({ listing, type: "channel" })}
            onOpenMission={openQuest}
            onOpenQuestInRealm={openInRealm}
            onPickOutpost={() => setPickingOutpost(true)}
            onPlace={(place) => dispatch({ place, type: "place" })}
            onStartQuest={() => void quickOpenQuest.start()}
          />
        </View>
      </PhoneSearchContext.Provider>
    </PhoneHeaderSetter.Provider>
  );
}

const useLocalStyles = makeThemedStyles((colors) => ({
  body: { flex: 1 },
  hidden: { display: "none" },
  narrow: { backgroundColor: colors.page, flex: 1 },
}));
