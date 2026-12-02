import type { MissionId, ThreadId } from "@outlore/contracts";
import { type ReactNode, useEffect, useMemo, useReducer, useRef } from "react";
import { Pressable, Text, View } from "react-native";
import { startAndroidUpdates } from "./src/foundation/androidUpdates/platform";
import { ArchiveNavigation } from "./src/foundation/archiveNavigation";
import { rememberPlace, resumedPlace } from "./src/foundation/colorScheme";
import { ActiveHostContext, HostMenuContext } from "./src/foundation/hostContext";
import { useKeyboardHeight } from "./src/foundation/keyboardHeight";
import { PageNavigation } from "./src/foundation/pageNavigation";
import { ThemeProvider } from "./src/foundation/theme";
import { useHostConnection } from "./src/foundation/useHostConnection";
import { useRightPanel } from "./src/foundation/useRightPanel";
import { RealmProvider, useRealms } from "./src/realms";
import type { RitualFormTarget } from "./src/rituals/ritualFormNavigation";
import { RitualFormNavigation } from "./src/rituals/ritualFormNavigation";
import type { SettingsSectionId } from "./src/settings/settingsSections";
import { AddHostModal } from "./src/shell/addHostModal";
import { AppScreen } from "./src/shell/appScreen";
import { AppStatusBar } from "./src/shell/appStatusBar";
import { useAppStyles } from "./src/shell/appStyles";
import { initialLocation, navigate, panelScopeOf, type QuestOrigin } from "./src/shell/location";
import { detailsModeOf } from "./src/shell/navigation";
import { useAttentionNotice } from "./src/shell/notifications";
import type { OutpostListing } from "./src/shell/questTree";
import { Shell } from "./src/shell/shell";
import type { Place } from "./src/shell/sidebar";
import { useWorkshopMenu } from "./src/shell/useWorkshopMenu";
import { useWorkshopTrip } from "./src/shell/useWorkshopTrip";
import { windowViewOf } from "./src/shell/windowView";
import { HostUpdateOffer, UpdateNotice } from "./src/updates";

function RealmThemeBridge({ children }: { readonly children: ReactNode }) {
  const { activeRealm, updateActiveLook, updateActiveTheme } = useRealms();
  return (
    <ThemeProvider
      look={activeRealm.look}
      onLookChange={updateActiveLook}
      onThemeChange={updateActiveTheme}
      realmTheme={activeRealm.theme}
    >
      {children}
    </ThemeProvider>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

function AppContent() {
  const styles = useAppStyles();
  const {
    isBrowser,
    pair,
    hostId,
    setHostId,
    hosts,
    computerName,
    deviceNoun,
    isAddingHost,
    setIsAddingHost,
    offer,
    client,
    setFailure,
    activeHost,
    status,
    retry,
    openUpdateLink,
  } = useHostConnection();
  const [location, dispatch] = useReducer(navigate, resumedPlace, initialLocation);
  const { openMission, openThread, selectedMission, place } = location;
  const rightPanel = useRightPanel(hostId, panelScopeOf(location));
  // The navigation reaches the panels, which skip rendering while their props are the same: it keeps one identity for
  // good, reading what changes (the open quest, the details panel) from refs, so one panel's change never renders another.
  const openMissionRef = useRef(openMission);
  openMissionRef.current = openMission;
  const rightPanelRef = useRef(rightPanel);
  rightPanelRef.current = rightPanel;
  const { navigation, sidebar } = useMemo(() => {
    const openMissionFromAnywhere = (id: MissionId, origin?: QuestOrigin) =>
      dispatch(origin === undefined ? { id, type: "quest" } : { id, origin, type: "quest" });
    const openSideQuest = (missionId: MissionId, id: ThreadId, origin?: QuestOrigin) =>
      dispatch(origin === undefined ? { id, missionId, type: "thread" } : { id, missionId, origin, type: "thread" });
    const goTo = (place: Place) => dispatch({ place, type: "place" });
    const openChannel = (listing: OutpostListing | null) => dispatch({ listing, type: "channel" });
    return {
      navigation: {
        backFromQuest: () => dispatch({ type: "backFromQuest" }),
        closeRitualForm: () => dispatch({ target: null, type: "ritualForm" }),
        goTo,
        openChannel,
        openMission: openMissionFromAnywhere,
        openParent: (quest: { workspaceId: string | null; workspaceName: string | null }) =>
          dispatch({ quest, type: "parent" }),
        openThread: openSideQuest,
        selectMission: (id: MissionId | null) => {
          dispatch({ id, type: "select" });
          rightPanelRef.current.show(id === null ? null : { tab: "quest" });
        },
        selectThread: (id: ThreadId | null) => {
          if (openMissionRef.current !== null) dispatch({ id, missionId: openMissionRef.current, type: "thread" });
        },
        setErrandStarter: (isOpen: boolean) => dispatch({ isOpen, type: "errandStarter" }),
        setPermissions: (isOpen: boolean) => dispatch({ isOpen, type: "permissions" }),
        setSettingsSection: (section: SettingsSectionId) => dispatch({ section, type: "section" }),
        showDetails: (isOpen: boolean) => rightPanelRef.current.show(isOpen ? { tab: "quest" } : null),
      },
      sidebar: {
        onOpenChannel: openChannel,
        onOpenChronicle: () => goTo("Chronicle"),
        onOpenErrands: (id: MissionId) => dispatch({ id, shouldShowErrands: true, type: "quest" }),
        onOpenMission: openMissionFromAnywhere,
        onOpenQuestsTab: (listing: OutpostListing | null) =>
          dispatch({ listing, shouldShowQuests: true, type: "channel" }),
        onOpenThread: openSideQuest,
      },
    };
  }, []);
  const onWorkshop = useWorkshopTrip({
    dispatch,
    isWorkshopOpen: place === "Settings" && openMission === null,
    panel: rightPanel,
  });
  useWorkshopMenu(place === "Settings" && openMission === null, onWorkshop);
  useAttentionNotice(client);
  const keyboardHeight = useKeyboardHeight();

  useEffect(() => rememberPlace(place), [place]);
  useEffect(startAndroidUpdates, []);
  // The browser's own chrome, the page behind the app, and the Dock's icon follow the theme and look in use.
  const hostMenu = useMemo(
    () => ({
      activeId: hostId,
      computerName,
      hasLocalComputer: !isBrowser,
      hosts,
      onAdd: () => setIsAddingHost(true),
      onChoose: (next: string | null) => {
        // Another computer's quests are not this one's: nothing open stays open.
        dispatch({ type: "host" });
        setFailure(null);
        setHostId(next);
      },
    }),
    [computerName, hostId, hosts, isBrowser, setFailure, setHostId, setIsAddingHost],
  );
  // Add a host, opened from the host menu or by a pairing link. It also shows over the screen that waits for a host, so a
  // link that opens the app while its host is unreachable is not lost.
  const addHostDialog = isAddingHost ? (
    <AddHostModal
      computerName={computerName}
      deviceNoun={deviceNoun}
      key={offer?.code ?? "manual"}
      offer={offer}
      onCancel={() => setIsAddingHost(false)}
      onPair={(code, deviceName) =>
        pair(code, deviceName).then((host) => {
          setIsAddingHost(false);
          hostMenu.onChoose(host.id);
          return host;
        })
      }
    />
  ) : null;
  const archiveNavigation = useMemo(
    () => ({
      outpost: () => dispatch({ place: "Home", type: "place" }),
      quest: (quest: { workspaceId: string | null; workspaceName: string | null }) =>
        dispatch({ quest, type: "parent" }),
    }),
    [],
  );
  const pageNavigation = useMemo(
    () => ({
      isChroniclerBudgetOpen: location.isChroniclerBudgetOpen,
      onChroniclerBudget: (isOpen: boolean) => dispatch({ isOpen, type: "chroniclerBudget" }),
      onPage: (page: typeof location.page) => dispatch({ page, type: "page" }),
      page: location.page,
    }),
    [location.isChroniclerBudgetOpen, location.page],
  );
  const ritualFormNavigation = useMemo(
    () => ({ open: (target: RitualFormTarget) => dispatch({ target, type: "ritualForm" }) }),
    [],
  );
  const detailsMode = detailsModeOf({ openMission, selectedMission });
  const isDetailsOpen = rightPanel.content?.tab === "quest";
  const details = useMemo(
    () =>
      detailsMode === "toggle"
        ? {
            isOpen: isDetailsOpen,
            onToggle: () =>
              rightPanelRef.current.show(rightPanelRef.current.content?.tab === "quest" ? null : { tab: "quest" }),
          }
        : null,
    [detailsMode, isDetailsOpen],
  );
  const view = useMemo(() => windowViewOf(location), [location]);
  // A browser with no host has nothing to show: it pairs first.
  if (status.kind === "pairing" || (status.canPair && isAddingHost)) {
    return (
      <View style={styles.center}>
        <AppStatusBar />
        <AddHostModal
          computerName={computerName}
          deviceNoun={deviceNoun}
          isRequired
          key={offer?.code ?? "manual"}
          offer={offer}
          onPair={(code, deviceName) =>
            pair(code, deviceName).then((host) => {
              setIsAddingHost(false);
              hostMenu.onChoose(host.id);
              retry();
              return host;
            })
          }
        />
      </View>
    );
  }
  if (status.kind === "connecting" || client === null) {
    return (
      <View style={styles.center}>
        <AppStatusBar />
        <Text style={styles.connecting}>{status.message}</Text>
        <UpdateNotice hasReleaseMismatch={status.hasReleaseMismatch} />
        {status.hasReleaseMismatch && <HostUpdateOffer key={hostId} onUpdated={retry} openLink={openUpdateLink} />}
        {status.canRetry && (
          <Pressable accessibilityRole="button" onPress={retry} style={styles.backButton}>
            <Text style={styles.backText}>Retry</Text>
          </Pressable>
        )}
        {status.canPair && (
          <Pressable accessibilityRole="button" onPress={() => setIsAddingHost(true)} style={styles.backButton}>
            <Text style={styles.backText}>Pair again</Text>
          </Pressable>
        )}
        {hosts
          .filter((host) => host.id !== hostId)
          .map((host) => (
            <Pressable
              accessibilityRole="button"
              key={host.id}
              onPress={() => hostMenu.onChoose(host.id)}
              style={styles.backButton}
            >
              <Text style={styles.backText}>Connect to {host.name}</Text>
            </Pressable>
          ))}
        {status.canUseComputer && (
          <Pressable accessibilityRole="button" onPress={() => hostMenu.onChoose(null)} style={styles.backButton}>
            <Text style={styles.backText}>Back to this computer</Text>
          </Pressable>
        )}
        {addHostDialog}
      </View>
    );
  }
  const shell = (
    <Shell
      client={client}
      details={details}
      dispatch={dispatch}
      isWorkshopOpen={place === "Settings" && location.openMission === null}
      location={location}
      onOpenChannel={sidebar.onOpenChannel}
      onOpenChronicle={sidebar.onOpenChronicle}
      onOpenErrands={sidebar.onOpenErrands}
      onOpenMission={sidebar.onOpenMission}
      onOpenQuestsTab={sidebar.onOpenQuestsTab}
      onOpenThread={sidebar.onOpenThread}
      onWorkshop={onWorkshop}
      openMission={openMission}
      openThread={openThread}
      rightPanel={rightPanel}
    >
      <AppScreen client={client} navigation={navigation} view={view} />
    </Shell>
  );
  return (
    <RealmProvider
      client={client}
      hostId={hostId}
      hostName={activeHost.name}
      isReachable={status.failure === null}
      onChooseHost={hostMenu.onChoose}
    >
      <RealmThemeBridge>
        <ActiveHostContext.Provider value={activeHost}>
          <HostMenuContext.Provider value={hostMenu}>
            <View style={[styles.screen, { paddingBottom: keyboardHeight }]}>
              <AppStatusBar />
              {status.failure !== null && (
                <View accessibilityRole="alert" style={styles.banner}>
                  <Text numberOfLines={2} style={styles.bannerText}>
                    {activeHost.name}: {status.failure}
                    {status.isRetrying ? " Trying again…" : ""}
                  </Text>
                  {status.hasReleaseMismatch && <UpdateNotice hasReleaseMismatch />}
                  {status.hasReleaseMismatch && (
                    <HostUpdateOffer key={hostId} onUpdated={retry} openLink={openUpdateLink} />
                  )}
                  {status.canRetry && (
                    <Pressable accessibilityRole="button" onPress={retry}>
                      <Text style={styles.bannerLink}>Retry</Text>
                    </Pressable>
                  )}
                  {isBrowser ? (
                    status.canPair && (
                      <Pressable accessibilityRole="button" onPress={() => setIsAddingHost(true)}>
                        <Text style={styles.bannerLink}>Pair again</Text>
                      </Pressable>
                    )
                  ) : (
                    <Pressable accessibilityRole="button" onPress={() => hostMenu.onChoose(null)}>
                      <Text style={styles.bannerLink}>Use this computer</Text>
                    </Pressable>
                  )}
                </View>
              )}
              <ArchiveNavigation.Provider value={archiveNavigation}>
                <PageNavigation.Provider value={pageNavigation}>
                  <RitualFormNavigation.Provider value={ritualFormNavigation}>
                    <View style={styles.root}>{shell}</View>
                  </RitualFormNavigation.Provider>
                </PageNavigation.Provider>
              </ArchiveNavigation.Provider>
            </View>
            {addHostDialog}
          </HostMenuContext.Provider>
        </ActiveHostContext.Provider>
      </RealmThemeBridge>
    </RealmProvider>
  );
}
