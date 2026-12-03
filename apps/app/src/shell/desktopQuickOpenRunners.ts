import { MissionId, RealmId, ThreadId } from "@outlore/contracts";
import type { Dispatch } from "react";
import { type RealmCard, realmCardOf } from "../realms";
import type { NavigationEvent } from "./location";
import type { OutpostListing } from "./questTree";
import { type QuickOpenActionId, type QuickOpenCommand, type QuickOpenRunners, runQuickOpenCommand } from "./quickOpen";

/** What the desktop's Quick open window can ask of the app around it. */
export type DesktopQuickOpenHost = {
  readonly cards: ReadonlyArray<RealmCard>;
  /** Turns the window's list into the Realm's Outposts, to start a quest in one. */
  readonly chooseOutpost: () => void;
  readonly close: () => void;
  readonly dispatch: Dispatch<NavigationEvent>;
  readonly hostKey: string;
  readonly onOpenArchive: () => void;
  readonly onOpenChannel: (listing: OutpostListing) => void;
  readonly onOpenChronicle: () => void;
  readonly onOpenLore: () => void;
  readonly onOpenMission: (id: MissionId) => void;
  readonly onOpenThread: (missionId: MissionId, threadId: ThreadId) => void;
  readonly onWorkshop: () => void;
  /** Opens a quest once the Realm it belongs to is the one on show. */
  readonly openInRealm: (missionId: MissionId, realmId: RealmId) => void;
  /** Records that a quest of this host was opened on this device, with its top thread as the pane to fall back to. */
  readonly recordOpened: (missionId: string, topThreadId: string | null) => void;
  /** Shows in the window why a choice could not be carried out. */
  readonly refuse: (reason: string) => void;
  readonly startQuest: (outpostId: string | null) => void;
  readonly switchRealm: (card: RealmCard) => void;
};

/** What the desktop runs for each kind of command and each built-in action. */
const runnersOf = (host: DesktopQuickOpenHost): QuickOpenRunners => {
  const leaveFor = (act: () => void) => {
    host.close();
    act();
  };
  // A Realm whose card is gone cannot be switched to: the window stays open and says so.
  const leaveForRealm = (hostId: string, realmId: string, enter: (card: RealmCard) => void) => {
    const card = realmCardOf(host.cards, hostId, realmId);
    if (card === null) host.refuse("That Realm is no longer available.");
    else leaveFor(() => enter(card));
  };
  const actions = {
    // Choosing where to start a quest keeps the window open.
    "new-outpost-quest": host.chooseOutpost,
    "new-quest": () => leaveFor(() => host.startQuest(null)),
    "open-archive": () => leaveFor(host.onOpenArchive),
    "open-chronicle": () => leaveFor(host.onOpenChronicle),
    "open-lore": () => leaveFor(host.onOpenLore),
    "open-workshop": () => leaveFor(host.onWorkshop),
    "reopen-pane": () => leaveFor(() => host.dispatch({ type: "reopenPane" })),
  } satisfies Record<QuickOpenActionId, () => void>;
  return {
    action: ({ actionId }) => actions[actionId](),
    openChannel: ({ outpostId, outpostTitle }) =>
      leaveFor(() => host.onOpenChannel({ id: outpostId, name: outpostTitle })),
    openErrand: ({ missionId, threadId }) =>
      leaveFor(() => {
        host.recordOpened(missionId, null);
        host.onOpenThread(MissionId.make(missionId), ThreadId.make(threadId));
      }),
    openQuest: ({ missionId, topThreadId }) =>
      leaveFor(() => {
        host.recordOpened(missionId, topThreadId);
        host.onOpenMission(MissionId.make(missionId));
      }),
    splitErrand: ({ missionId, threadId }) =>
      leaveFor(() => {
        host.recordOpened(missionId, null);
        host.dispatch({
          id: ThreadId.make(threadId),
          missionId: MissionId.make(missionId),
          shouldSplitPane: true,
          type: "thread",
        });
      }),
    startQuestInOutpost: ({ outpostId }) => leaveFor(() => host.startQuest(outpostId)),
    switchHostRealm: ({ hostId, realmId }) => leaveForRealm(hostId, realmId, host.switchRealm),
    switchToRealmQuest: ({ missionId, realmId, topThreadId }) =>
      leaveForRealm(host.hostKey, realmId, (card) => {
        host.recordOpened(missionId, topThreadId);
        host.switchRealm(card);
        host.openInRealm(MissionId.make(missionId), RealmId.make(realmId));
      }),
  };
};

/** Carries out the command of a chosen row on the desktop and the wide web. */
export const runDesktopQuickOpen = (command: QuickOpenCommand, host: DesktopQuickOpenHost): void =>
  runQuickOpenCommand(command, runnersOf(host));
