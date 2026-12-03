import { type MissionId, type ThreadId, WorkspaceId } from "@outlore/contracts";
import { type Dispatch, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useEmptyQuestRequest, useOpenInStartingRealm, useRealms } from "../realms";
import { closedPaneScopeOf, closedPanes, leafOf, listRecentQuestIds, markArrangementOpened } from "./arrangement";
import { runDesktopQuickOpen } from "./desktopQuickOpenRunners";
import type { Location, NavigationEvent } from "./location";
import type { OutpostListing } from "./questTree";
import {
  commandOfEntry,
  commandOfSplitEntry,
  type QuickOpenCommand,
  type QuickOpenErrandItem,
  QuickOpenModal,
  quickOpenErrandItemsOf,
  quickOpenOtherHostRealmItemsOf,
  quickOpenOutpostItemsOf,
  quickOpenQuestItemsOf,
  quickOpenShortcutOf,
  shortcutPlatformOf,
} from "./quickOpen";
import { usePendingRealmQuest } from "./usePendingRealmQuest";

// The errand search follows the field with the same delay the Outpost folder picker uses; a stale answer is dropped.
const searchDelayMs = 180;

/** Props for the desktop and wide-web Quick open window. */
export type DesktopQuickOpenProps = {
  readonly client: ServiceClient;
  /** Asks the window's panes to split or to bring a closed pane back. */
  readonly dispatch: Dispatch<NavigationEvent>;
  /** Whether the window is shown; its opening chords work while it is not. */
  readonly isVisible: boolean;
  readonly location: Location;
  readonly onClose: () => void;
  readonly onOpenArchive: () => void;
  readonly onOpenChannel: (listing: OutpostListing) => void;
  readonly onOpenChronicle: () => void;
  readonly onOpenLore: () => void;
  readonly onOpenMission: (id: MissionId) => void;
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onWorkshop: () => void;
  /** Shows the window, as the search field does; a failed start shows its refusal there. */
  readonly onOpen: () => void;
};

/**
 * The desktop's Quick open (realm-workspaces): a window over the panes searching the host's quests, the current
 * Realm's errands and Outposts, the other Realms' quests with their Crests, and the other hosts' Realm cards.
 */
export function DesktopQuickOpen({
  client,
  dispatch,
  isVisible,
  location,
  onClose,
  onOpen,
  onOpenArchive,
  onOpenChannel,
  onOpenChronicle,
  onOpenLore,
  onOpenMission,
  onOpenThread,
  onWorkshop,
}: DesktopQuickOpenProps) {
  const { activeRealm, activeRealmId, realms, switchRealm } = useRealms();
  const hostKey = activeRealm.hostId;
  const emptyQuestRequest = useEmptyQuestRequest();
  const openInStartingRealm = useOpenInStartingRealm();
  const { data } = useServiceQuery(client, isVisible ? listedMissions : null);
  const [query, setQuery] = useState("");
  const [errands, setErrands] = useState<ReadonlyArray<QuickOpenErrandItem>>([]);
  const [isChoosingOutpost, setIsChoosingOutpost] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const quests = useMemo(
    () => (data === null ? [] : quickOpenQuestItemsOf(data.missions, realms, hostKey)),
    [data, hostKey, realms],
  );
  const outposts = useMemo(() => (data === null ? [] : quickOpenOutpostItemsOf(data.workspaces)), [data]);
  const otherHostRealms = useMemo(() => quickOpenOtherHostRealmItemsOf(realms, hostKey), [hostKey, realms]);
  const recentQuestIds = useMemo(() => (isVisible ? listRecentQuestIds(hostKey) : []), [hostKey, isVisible]);
  const platform = useMemo(shortcutPlatformOf, []);
  const { openMission } = location;
  const canReopenPane = openMission !== null && closedPanes.has(closedPaneScopeOf(hostKey, openMission), () => true);

  // The errands of the current Realm follow the field: a blank field matches nothing, and a refusal only empties the list.
  useEffect(() => {
    if (!isVisible || query.trim() === "") {
      setErrands([]);
      return;
    }
    let isCurrent = true;
    const timer = setTimeout(() => {
      client.request({ _tag: "SearchErrands", realmId: activeRealmId, search: query }).then(
        (matches) => {
          if (isCurrent) setErrands(quickOpenErrandItemsOf(matches));
        },
        () => {
          if (isCurrent) setErrands([]);
        },
      );
    }, searchDelayMs);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [activeRealmId, client, isVisible, query]);

  const openInRealm = usePendingRealmQuest(activeRealmId, location, onOpenMission);

  // The chords that open Quick open and reopen a pane work while it is closed; the window handles its own keys while it is open.
  useEffect(() => {
    if (isVisible || Platform.OS !== "web" || typeof window === "undefined") return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const shortcut = quickOpenShortcutOf(event, platform);
      if (shortcut !== "quick-open" && shortcut !== "reopen-pane") return;
      event.preventDefault();
      if (shortcut === "quick-open") onOpen();
      else dispatch({ type: "reopenPane" });
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [dispatch, isVisible, onOpen, platform]);

  const close = () => {
    // A refusal that was seen goes with the window, or it would greet the next opening, in whatever Realm.
    setFailure(null);
    setIsChoosingOutpost(false);
    onClose();
  };

  // Records that a quest of this host was opened on this device, with its top thread as the pane to fall back to.
  const recordOpened = (missionId: string, topThreadId: string | null) => {
    markArrangementOpened(
      hostKey,
      missionId,
      topThreadId === null
        ? null
        : {
            arrangement: leafOf(topThreadId),
            folded: [],
            recency: [topThreadId],
          },
    );
  };

  const startQuest = (outpostId: string | null) => {
    const creation = client.request(emptyQuestRequest(outpostId === null ? null : WorkspaceId.make(outpostId)));
    void openInStartingRealm(
      creation,
      (started) => onOpenMission(started.missionId),
      (reason) => {
        // The window is already away; the refusal is shown where the action was chosen.
        setFailure(messageOf(reason));
        onOpen();
      },
    );
  };

  const run = (command: QuickOpenCommand) => {
    setFailure(null);
    runDesktopQuickOpen(command, {
      cards: realms,
      chooseOutpost: () => setIsChoosingOutpost(true),
      close,
      dispatch,
      hostKey,
      onOpenArchive,
      onOpenChannel,
      onOpenChronicle,
      onOpenLore,
      onOpenMission,
      onOpenThread,
      onWorkshop,
      openInRealm,
      recordOpened,
      refuse: setFailure,
      startQuest,
      switchRealm,
    });
  };

  return (
    <QuickOpenModal
      canReopenPane={canReopenPane}
      currentRealmId={activeRealmId}
      errands={errands}
      failure={failure}
      isChoosingOutpost={isChoosingOutpost}
      isVisible={isVisible}
      onClose={close}
      onOpenInSplit={(entry) => run(commandOfSplitEntry(entry, isChoosingOutpost))}
      onQueryChange={setQuery}
      onSelect={(entry) => run(commandOfEntry(entry, isChoosingOutpost))}
      otherHostRealms={otherHostRealms}
      outposts={outposts}
      quests={quests}
      recentQuestIds={recentQuestIds}
    />
  );
}
