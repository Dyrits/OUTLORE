import { MissionId, RealmId, ThreadId, WorkspaceId } from "@outlore/contracts";
import { type Dispatch, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { messageOf, type ServiceClient } from "../foundation/client";
import { listedMissions } from "../foundation/queries";
import { useServiceQuery } from "../foundation/useServiceQuery";
import { useEmptyQuestRequest, useOpenInStartingRealm, useRealms } from "../realms";
import { leafOf, listRecentQuestIds, markArrangementOpened } from "./arrangement";
import { closedPaneScopeOf, closedPanes } from "./arrangement/closedPanes";
import type { Location, NavigationEvent } from "./location";
import type { OutpostListing } from "./questTree";
import { QuickOpenModal } from "./quickOpen";
import type { QuickOpenEntry, QuickOpenErrandItem } from "./quickOpen/quickOpenEntries";
import {
  quickOpenErrandItemsOf,
  quickOpenOtherHostRealmItemsOf,
  quickOpenOutpostItemsOf,
  quickOpenQuestItemsOf,
} from "./quickOpen/quickOpenItems";
import { commandOfEntry, commandOfSplitEntry, type QuickOpenCommand } from "./quickOpen/quickOpenSelection";
import { quickOpenShortcutOf, shortcutPlatformOf } from "./quickOpen/quickOpenShortcuts";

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

  // A quest chosen in another Realm of the host waits for the switch to settle: the Realm's own restored location
  // lands first, and the quest opens in its Realm right after, as the phone's sheet does.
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
    onOpenMission(pendingQuest.missionId);
  }, [activeRealmId, location, onOpenMission, pendingQuest]);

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

  const run = (entry: QuickOpenEntry, command: QuickOpenCommand) => {
    setFailure(null);
    // Choosing where to start a quest keeps the window open: the list becomes the Realm's Outposts.
    if (command.kind === "action" && command.actionId === "new-outpost-quest") {
      setIsChoosingOutpost(true);
      return;
    }
    const realmCard =
      command.kind === "switchToRealmQuest"
        ? realms.find((candidate) => candidate.hostId === hostKey && candidate.id === command.realmId)
        : command.kind === "switchHostRealm"
          ? realms.find((candidate) => candidate.hostId === command.hostId && candidate.id === command.realmId)
          : undefined;
    // A Realm whose card is gone cannot be switched to: the window stays open and says so.
    if ((command.kind === "switchToRealmQuest" || command.kind === "switchHostRealm") && realmCard === undefined) {
      setFailure("That Realm is no longer available.");
      return;
    }
    setIsChoosingOutpost(false);
    close();
    if (command.kind === "openQuest") {
      recordOpened(command.missionId, command.topThreadId);
      onOpenMission(MissionId.make(command.missionId));
      return;
    }
    if (command.kind === "openErrand") {
      markArrangementOpened(hostKey, command.missionId, null);
      onOpenThread(MissionId.make(command.missionId), ThreadId.make(command.threadId));
      return;
    }
    if (command.kind === "splitErrand") {
      markArrangementOpened(hostKey, command.missionId, null);
      dispatch({
        id: ThreadId.make(command.threadId),
        missionId: MissionId.make(command.missionId),
        shouldSplitPane: true,
        type: "thread",
      });
      return;
    }
    if (command.kind === "openChannel") {
      onOpenChannel({ id: command.outpostId, name: command.outpostTitle });
      return;
    }
    if (command.kind === "startQuestInOutpost") {
      startQuest(command.outpostId);
      return;
    }
    if (command.kind === "switchToRealmQuest") {
      if (realmCard === undefined) return;
      recordOpened(command.missionId, entry._tag === "Quest" ? entry.topThreadId : null);
      switchRealm(realmCard);
      setPendingQuest({ missionId: MissionId.make(command.missionId), realmId: RealmId.make(command.realmId) });
      return;
    }
    if (command.kind === "switchHostRealm") {
      if (realmCard !== undefined) switchRealm(realmCard);
      return;
    }
    if (command.actionId === "new-quest") startQuest(null);
    else if (command.actionId === "reopen-pane") dispatch({ type: "reopenPane" });
    else if (command.actionId === "open-chronicle") onOpenChronicle();
    else if (command.actionId === "open-archive") onOpenArchive();
    else if (command.actionId === "open-lore") onOpenLore();
    else onWorkshop();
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
      onOpenInSplit={(entry) => run(entry, commandOfSplitEntry(entry, isChoosingOutpost))}
      onQueryChange={setQuery}
      onSelect={(entry) => run(entry, commandOfEntry(entry, isChoosingOutpost))}
      otherHostRealms={otherHostRealms}
      outposts={outposts}
      quests={quests}
      recentQuestIds={recentQuestIds}
    />
  );
}
