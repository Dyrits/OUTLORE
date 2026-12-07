import type { MissionSummary, RealmId, WorkspaceId } from "@outlore/contracts";
import { type DeviceStorage, deviceStorage } from "../../foundation/deviceStorage";
import { type OutpostMark, outpostMarkOf } from "../../foundation/outpostMark";
import {
  type Destination,
  type MoveConfirmation,
  moveConfirmationOf,
  noOutpostDestination,
} from "../../quests/questMove";

/** Device storage key for unfolded Outpost and quest ids per Realm (task 21). */
export const outpostFoldsStorageKey = "outlore:outpost-folds-1";

/** Unfolded Outpost and quest ids for one Realm on this device; empty means all folded (the default). */
export type OutpostFolds = {
  readonly isBorderlandsOpen: boolean;
  readonly openOutposts: ReadonlyArray<string>;
  readonly openQuests: ReadonlyArray<string>;
};

const emptyFolds: OutpostFolds = {
  isBorderlandsOpen: false,
  openOutposts: [],
  openQuests: [],
};

type StoredFoldsByRealm = Record<string, unknown>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseStoredFolds = (raw: string | null): StoredFoldsByRealm => {
  if (raw === null) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed));
  } catch {
    return {};
  }
};

/** Reads the unfolded Outposts and quests for one Realm on this device; defaults to all folded. */
export const readOutpostFolds = (realmId: RealmId, storage: DeviceStorage = deviceStorage): OutpostFolds => {
  const map = parseStoredFolds(storage.getItem(outpostFoldsStorageKey));
  const entry = Object.hasOwn(map, realmId) ? map[realmId] : null;
  if (!isRecord(entry)) return emptyFolds;
  return {
    isBorderlandsOpen: entry.isBorderlandsOpen === true,
    openOutposts: Array.isArray(entry.openOutposts) ? entry.openOutposts.filter((id) => typeof id === "string") : [],
    openQuests: Array.isArray(entry.openQuests) ? entry.openQuests.filter((id) => typeof id === "string") : [],
  };
};

/** Writes the unfolded Outposts and quests for one Realm on this device without clobbering other Realms. */
export const saveOutpostFolds = (
  realmId: RealmId,
  folds: OutpostFolds,
  storage: DeviceStorage = deviceStorage,
): void => {
  const map = parseStoredFolds(storage.getItem(outpostFoldsStorageKey));
  storage.setItem(outpostFoldsStorageKey, JSON.stringify({ ...map, [realmId]: folds }));
};

/** Toggles one id inside a list of unfolded ids. */
export const toggledIdOf = (ids: ReadonlyArray<string>, targetId: string): ReadonlyArray<string> =>
  ids.includes(targetId) ? ids.filter((id) => id !== targetId) : [...ids, targetId];

/** The colored status dot for an Outpost or the Borderlands, derived from its non-Ritual quests. */
export const outpostDotOf = (quests: ReadonlyArray<MissionSummary>): OutpostMark | null =>
  outpostMarkOf(quests.filter((quest) => quest.ritual === null).map((quest) => quest.state));

/** The destination choices offered in a quest's "Move to" menu: every active Outpost plus the Borderlands. */
export const moveDestinationsOf = (
  outposts: ReadonlyArray<{ readonly id: WorkspaceId; readonly name: string }>,
  currentOutpostId: WorkspaceId | null,
): ReadonlyArray<Destination> => [
  ...outposts
    .filter((outpost) => outpost.id !== currentOutpostId)
    .map((outpost): Destination => ({ id: outpost.id, name: outpost.name })),
  ...(currentOutpostId === null ? [] : [{ ...noOutpostDestination, name: "Borderlands" }]),
];

/** Pending quest move opened by dropping a quest onto an Outpost or choosing "Move to". */
export type PendingQuestMove = {
  readonly confirmation: MoveConfirmation;
  readonly destination: Destination;
  readonly mission: MissionSummary;
};

/** Builds a pending quest move for a drop or menu choice, or null when the quest is already there. */
export const pendingQuestMoveOf = (mission: MissionSummary, destination: Destination): PendingQuestMove | null => {
  const confirmation = moveConfirmationOf(mission, destination);
  return confirmation === null ? null : { confirmation, destination, mission };
};
