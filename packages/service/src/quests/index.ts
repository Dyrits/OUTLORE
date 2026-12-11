// What a quest is, where it stands and where it is, read from storage and, for Chronicler's, marked there: the folder
// both the work and the connectors depend on.
export {
  readChannelRealm,
  readOutpostRealm,
  readQuestPlacement,
  readThreadRealm,
} from "./placementReads.ts";
export {
  endedStandings,
  everyStanding,
  isChroniclerChannelThread,
  isChroniclerQuest,
  isChroniclerThread,
  isChroniclerTopThread,
  isCompanionThread,
  isErrandArchivedOf,
  isErrandShownOf,
  isHostChroniclerOf,
  isNotArchivedErrandOf,
  isNotBeingDeletedOf,
  isQuestKindOf,
  isQuestStandingOf,
  isVisibleQuestOf,
  makeQuestChronicler,
  moveHostChroniclers,
  questKindTextOf,
  questsFrom,
  readChroniclerPlace,
  refuseGuildmaster,
  standingOf,
  unarchivedStandings,
} from "./questVisibility.ts";
