import type { HostId } from "@outlore/contracts";
import { type Dispatch, useEffect, useMemo, useReducer } from "react";
import { View } from "react-native";
import { startAndroidUpdates } from "./src/foundation/androidUpdates/platform";
import { ArchiveNavigation } from "./src/foundation/archiveNavigation";
import {
  ActiveHostContext,
  ConnectedClientContext,
  HostMenuContext,
  type HostMenuProps,
} from "./src/foundation/hostContext";
import { useKeyboardHeight } from "./src/foundation/keyboardHeight";
import { PageNavigation } from "./src/foundation/pageNavigation";
import { useHostConnection } from "./src/foundation/useHostConnection";
import { useRightPanel } from "./src/foundation/useRightPanel";
import { usePhoneUse } from "./src/phone/usePhoneUse";
import { CreateRealmModal, creationHostsOf, RealmCreationProvider, useRealmCreation } from "./src/realmManagement";
import { localHostKey, RealmProvider, RealmThemeBridge, removeHostRealmCards } from "./src/realms";
import { RitualFormNavigation } from "./src/rituals/ritualFormNavigation";
import { AddHostModal } from "./src/shell/addHostModal";
import { AppScreen } from "./src/shell/appScreen";
import { AppStatusBar } from "./src/shell/appStatusBar";
import { useAppStyles } from "./src/shell/appStyles";
import { ConnectingScreen } from "./src/shell/connectingScreen";
import { HostBanner } from "./src/shell/hostBanner";
import { initialLocation, isWorkshopOpenOf, navigate, panelScopeOf } from "./src/shell/location";
import { useAttentionNotice } from "./src/shell/notifications";
import { Shell } from "./src/shell/shell";
import { useAppNavigation } from "./src/shell/useAppNavigation";
import { useRealmLocations } from "./src/shell/useRealmLocations";
import { useWorkshopMenu } from "./src/shell/useWorkshopMenu";
import { useWorkshopTrip } from "./src/shell/useWorkshopTrip";
import { useWidgetSpace } from "./src/ui/widgetKeys";

/** Root application mounting one Realm-fed ThemeProvider above pairing, connecting, and shell screens. */
export function App() {
  const connection = useHostConnection();
  useWidgetSpace();
  usePhoneUse(connection.phoneLink.client, connection.phoneLink.deviceId);
  const [location, dispatch] = useReducer(navigate, null, initialLocation);

  const hostMenu = useMemo<HostMenuProps>(
    () => ({
      activeId: connection.hostId,
      computerName: connection.computerName,
      hasLocalComputer: !connection.isBrowser,
      hosts: connection.hosts,
      isActiveReachable: connection.status.failure === null,
      onAdd: () => connection.setIsAddingHost(true),
      onChoose: (next: string | null) => {
        // Another computer's quests are not this one's: nothing open stays open.
        dispatch({ type: "host" });
        connection.setFailure(null);
        connection.setHostId(next);
      },
      onRemove: async (targetHostId: HostId) => {
        const hasLeftHost = await connection.removeHost(targetHostId);
        removeHostRealmCards(targetHostId);
        if (hasLeftHost) {
          dispatch({ type: "host" });
          connection.setFailure(null);
        }
      },
    }),
    [connection],
  );

  const knownHostKeys = useMemo<ReadonlySet<string> | null>(() => {
    if (!connection.hasLoadedHosts) return null;
    const keys = new Set<string>(connection.hosts.map((host) => host.id));
    if (!connection.isBrowser) keys.add(localHostKey);
    return keys;
  }, [connection.hasLoadedHosts, connection.hosts, connection.isBrowser]);

  return (
    <RealmProvider
      client={connection.client}
      hostId={connection.hostId}
      hostName={connection.activeHost.name}
      isReachable={connection.status.failure === null}
      knownHostKeys={knownHostKeys}
      onChooseHost={hostMenu.onChoose}
      readChosenHostId={connection.readHostId}
      watch={connection}
    >
      <RealmThemeBridge>
        <RealmCreationProvider>
          <AppWindow connection={connection} dispatch={dispatch} hostMenu={hostMenu} location={location} />
        </RealmCreationProvider>
      </RealmThemeBridge>
    </RealmProvider>
  );
}

type AppWindowProps = {
  readonly connection: ReturnType<typeof useHostConnection>;
  readonly dispatch: Dispatch<Parameters<typeof navigate>[1]>;
  readonly hostMenu: HostMenuProps;
  readonly location: ReturnType<typeof initialLocation>;
};

function AppWindow({ connection, dispatch, hostMenu, location }: AppWindowProps) {
  const styles = useAppStyles();
  const realmCreation = useRealmCreation();
  const {
    activeHost,
    client,
    computerName,
    deviceNoun,
    hostId,
    hosts,
    isAddingHost,
    isBrowser,
    offer,
    openUpdateLink,
    pair,
    retry,
    setIsAddingHost,
    status,
  } = connection;
  useRealmLocations(location, dispatch, hostId);
  const { openMission, openThread } = location;
  const rightPanel = useRightPanel(hostId, panelScopeOf(location));
  const { archiveNavigation, details, navigation, pageNavigation, ritualFormNavigation, sidebar, view } =
    useAppNavigation(location, dispatch, rightPanel);

  const onWorkshop = useWorkshopTrip({
    dispatch,
    isWorkshopOpen: isWorkshopOpenOf(location),
    panel: rightPanel,
  });
  useWorkshopMenu(isWorkshopOpenOf(location), onWorkshop);
  useAttentionNotice(client);
  const keyboardHeight = useKeyboardHeight();
  useEffect(startAndroidUpdates, []);

  // Add a host, opened from the host menu or by a pairing link, also over the screen that waits for a host.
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

  // Creating a Realm stands above every screen, so a host switch to its chosen host keeps it open until it is created.
  // It steps aside while a host is being added and comes back with its draft.
  const createRealmDialog =
    realmCreation.isCreating && !isAddingHost ? (
      <CreateRealmModal
        client={client}
        connectionFailure={status.failure}
        hostId={hostId}
        hosts={creationHostsOf({ computerName, hasLocalComputer: !isBrowser, hosts })}
        onAddHost={() => setIsAddingHost(true)}
        onCancel={realmCreation.close}
        onChooseHost={hostMenu.onChoose}
      />
    ) : null;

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
      <>
        <ConnectingScreen
          addHostDialog={addHostDialog}
          hostId={hostId}
          hosts={hosts}
          onChooseHost={hostMenu.onChoose}
          onOpenAddHost={() => setIsAddingHost(true)}
          onRetry={retry}
          openUpdateLink={openUpdateLink}
          status={status}
        />
        {createRealmDialog}
      </>
    );
  }
  return (
    <ConnectedClientContext.Provider value={client}>
      <ActiveHostContext.Provider value={activeHost}>
        <HostMenuContext.Provider value={hostMenu}>
          <View style={[styles.screen, { paddingBottom: keyboardHeight }]}>
            <AppStatusBar />
            <HostBanner
              hostId={hostId}
              hostName={activeHost.name}
              isBrowser={isBrowser}
              onOpenAddHost={() => setIsAddingHost(true)}
              onRetry={retry}
              onUseComputer={() => hostMenu.onChoose(null)}
              openUpdateLink={openUpdateLink}
              status={status}
            />
            <ArchiveNavigation.Provider value={archiveNavigation}>
              <PageNavigation.Provider value={pageNavigation}>
                <RitualFormNavigation.Provider value={ritualFormNavigation}>
                  <View style={styles.root}>
                    <Shell
                      client={client}
                      details={details}
                      dispatch={dispatch}
                      isWorkshopOpen={isWorkshopOpenOf(location)}
                      location={location}
                      onOpenArchive={sidebar.onOpenArchive}
                      onOpenChannel={sidebar.onOpenChannel}
                      onOpenChronicle={sidebar.onOpenChronicle}
                      onOpenCompanions={sidebar.onOpenCompanions}
                      onOpenInbox={sidebar.onOpenInbox}
                      onOpenLore={sidebar.onOpenLore}
                      onOpenMission={sidebar.onOpenMission}
                      onOpenReserves={sidebar.onOpenReserves}
                      onOpenThread={sidebar.onOpenThread}
                      onWorkshop={onWorkshop}
                      openMission={openMission}
                      openThread={openThread}
                      rightPanel={rightPanel}
                    >
                      <AppScreen client={client} navigation={navigation} view={view} />
                    </Shell>
                  </View>
                </RitualFormNavigation.Provider>
              </PageNavigation.Provider>
            </ArchiveNavigation.Provider>
          </View>
          {addHostDialog}
          {createRealmDialog}
        </HostMenuContext.Provider>
      </ActiveHostContext.Provider>
    </ConnectedClientContext.Provider>
  );
}
