import type { MissionId, ThreadId } from "@outlore/contracts";
import { initialLocation, type Location, type NavigationEvent, navigate } from "../../src/shell/location";

/** The quest most locations open. */
export const quest = "q1" as MissionId;
const otherQuest = "q2" as MissionId;
const errand = "t1" as ThreadId;
const outpost = { id: "a", name: "A" };
const ritual = { kind: "create", originMissionId: null, outpostId: null, outpostPath: null } as const;

const walk = (...events: ReadonlyArray<NavigationEvent>): Location => events.reduce(navigate, initialLocation(null));
const place = (name: Location["place"]): NavigationEvent => ({ place: name, type: "place" });
const channel: NavigationEvent = { listing: outpost, type: "channel" };
const form: NavigationEvent = { target: ritual, type: "ritualForm" };
const workshop: NavigationEvent = { type: "workshop" };
const open: NavigationEvent = { id: quest, type: "quest" };
const openInChannel: NavigationEvent = { id: quest, origin: "channel", type: "quest" };
const starter: NavigationEvent = { isOpen: true, type: "errandStarter" };

/** The locations the window's layers and screens are checked at, by name. */
export const locations: Readonly<Record<string, Location>> = {
  archived: walk(place("Archived")),
  borderlands: walk({ listing: null, type: "channel" }),
  channel: walk(channel),
  channelForm: walk(channel, form),
  channelQuest: walk(channel, openInChannel),
  channelQuestForm: walk(channel, openInChannel, form),
  channelQuests: walk({ listing: outpost, shouldShowQuests: true, type: "channel" }),
  channelQuestWorkshop: walk(channel, openInChannel, workshop),
  channelWorkshop: walk(channel, workshop),
  chronicle: walk(place("Chronicle")),
  chronicler: walk(place("Chronicler")),
  errand: walk(open, { id: errand, missionId: quest, type: "thread" }),
  errandsList: walk({ id: quest, shouldShowErrands: true, type: "quest" }),
  home: walk(),
  homeForm: walk(form),
  inbox: walk(place("Inbox")),
  inboxForm: walk(place("Inbox"), form),
  lore: walk(place("Lore")),
  otherQuest: walk({ id: otherQuest, type: "quest" }),
  permissions: walk(place("Settings"), { isOpen: true, type: "permissions" }),
  quest: walk(open),
  questForm: walk(open, form),
  questStarter: walk(open, starter),
  questStarterForm: walk(open, starter, form),
  questWorkshop: walk(open, workshop),
  questWorkshopForm: walk(open, workshop, form),
  reserves: walk(place("Reserves")),
  settings: walk(place("Settings")),
  starterNoQuest: walk(starter),
  workshopFromHome: walk(workshop),
};
