import { deviceStorage } from "../../foundation/deviceStorage";
import { type Arrangement, normalizeArrangement, paneIdsOf, pruneArrangement } from "./arrangement";
import {
  type ArrangementRecords,
  arrangementRecordsOf,
  arrangementRecordsTextOf,
  type SavedArrangement,
} from "./arrangementRecord";

/** Versioned storage key holding per-host per-quest pane arrangements. */
export const arrangementStorageKey = "outlore:arrangements-1";

/** Persistence adapter for quest arrangements, backed by localStorage or an in-memory fake. */
export interface ArrangementStorage {
  readonly getItem: (key: string) => string | null;
  readonly removeItem: (key: string) => void;
  readonly setItem: (key: string, value: string) => void;
}

/** What the owner arranged in a quest: the tree, its pane recency, and the panes they folded. */
export type ArrangedPanes = {
  readonly arrangement: Arrangement;
  readonly folded: ReadonlyArray<string>;
  readonly recency: ReadonlyArray<string>;
};

// The device's own store, as for Realm cards and the theme: the phone's secure store on Android, where the browser's
// storage does not exist. Like every device-local store in the app, a refused write keeps the change in memory only.
const deviceArrangementStorage: ArrangementStorage = deviceStorage;

/** Creates an isolated in-memory arrangement storage fake for tests. */
export const createMemoryArrangementStorage = (): ArrangementStorage => {
  const entries = new Map<string, string>();
  return {
    getItem: (key) => entries.get(key) ?? null,
    removeItem: (key) => {
      entries.delete(key);
    },
    setItem: (key, value) => {
      entries.set(key, value);
    },
  };
};

const readRecords = (storage: ArrangementStorage): ArrangementRecords =>
  arrangementRecordsOf(storage.getItem(arrangementStorageKey));

const savedOf = (records: ArrangementRecords, hostKey: string, questId: string): SavedArrangement | null => {
  if (!Object.hasOwn(records.hosts, hostKey)) return null;
  const entries = records.hosts[hostKey];
  if (entries === undefined || !Object.hasOwn(entries, questId)) return null;
  return entries[questId] ?? null;
};

// A record of a newer version is left as it is: this version cannot read it, so writing would lose what it holds.
const writeSaved = (
  storage: ArrangementStorage,
  hostKey: string,
  questId: string,
  saved: SavedArrangement | null,
): void => {
  const records = readRecords(storage);
  if (!records.isWritable) return;
  const current = Object.hasOwn(records.hosts, hostKey) ? (records.hosts[hostKey] ?? {}) : {};
  const entries = Object.fromEntries(Object.entries(current).filter(([entryQuestId]) => entryQuestId !== questId));
  const nextEntries = saved === null ? entries : { ...entries, [questId]: saved };
  const otherHosts = Object.fromEntries(Object.entries(records.hosts).filter(([entryHost]) => entryHost !== hostKey));
  const hosts = Object.keys(nextEntries).length === 0 ? otherHosts : { ...otherHosts, [hostKey]: nextEntries };
  storage.setItem(arrangementStorageKey, arrangementRecordsTextOf(hosts));
};

const cleanedFoldedOf = (folded: ReadonlyArray<string>, paneIds: ReadonlySet<string>): ReadonlyArray<string> => {
  const kept = [...new Set(folded.filter((paneId) => paneIds.has(paneId)))];
  return kept.length === paneIds.size ? [] : kept;
};

const cleanedOf = (panes: ArrangedPanes, openedAt: number, updatedAt: number): SavedArrangement => {
  const arrangement = normalizeArrangement(panes.arrangement);
  const paneIds = new Set(paneIdsOf(arrangement));
  return {
    arrangement,
    folded: cleanedFoldedOf(panes.folded, paneIds),
    openedAt,
    recency: panes.recency.filter((paneId) => paneIds.has(paneId)),
    updatedAt,
  };
};

/**
 * Loads a quest's saved arrangement for a host; with a known list of panes it drops the panes no longer listed and keeps
 * the surviving shape, and with null (the list is unknown or still loading) it drops nothing.
 */
export const loadArrangement = (
  hostKey: string,
  questId: string,
  validPaneIds: ReadonlySet<string> | ReadonlyArray<string> | null = null,
  storage: ArrangementStorage = deviceArrangementStorage,
): SavedArrangement | null => {
  const saved = savedOf(readRecords(storage), hostKey, questId);
  if (saved === null) return null;
  if (validPaneIds === null) return saved;
  const arrangement = pruneArrangement(saved.arrangement, validPaneIds);
  if (arrangement === null) return null;
  const paneIds = new Set(paneIdsOf(arrangement));
  return {
    ...saved,
    arrangement,
    folded: cleanedFoldedOf(saved.folded, paneIds),
    recency: saved.recency.filter((paneId) => paneIds.has(paneId)),
  };
};

/** Persists a quest's normalized arrangement, pane recency, and folded panes for a host. */
export const saveArrangement = (
  hostKey: string,
  questId: string,
  panes: ArrangedPanes,
  storage: ArrangementStorage = deviceArrangementStorage,
  updatedAt = Date.now(),
): SavedArrangement => {
  const previous = savedOf(readRecords(storage), hostKey, questId);
  const saved = cleanedOf(panes, previous?.openedAt ?? updatedAt, updatedAt);
  writeSaved(storage, hostKey, questId, saved);
  return saved;
};

/** Records that a quest was opened on this device without overwriting an existing saved layout or its change time. */
export const markArrangementOpened = (
  hostKey: string,
  questId: string,
  fallbackPanes: ArrangedPanes | null,
  storage: ArrangementStorage = deviceArrangementStorage,
  openedAt = Date.now(),
): void => {
  const previous = savedOf(readRecords(storage), hostKey, questId);
  if (previous !== null) {
    writeSaved(storage, hostKey, questId, { ...previous, openedAt });
    return;
  }
  if (fallbackPanes === null) return;
  writeSaved(storage, hostKey, questId, cleanedOf(fallbackPanes, openedAt, openedAt));
};

/** Removes one quest's saved arrangement for a host. */
export const removeArrangement = (
  hostKey: string,
  questId: string,
  storage: ArrangementStorage = deviceArrangementStorage,
): void => {
  if (savedOf(readRecords(storage), hostKey, questId) !== null) writeSaved(storage, hostKey, questId, null);
};

/** Lists quest identifiers for one host from most recently opened on this device to least. */
export const listRecentQuestIds = (
  hostKey: string,
  storage: ArrangementStorage = deviceArrangementStorage,
): ReadonlyArray<string> => {
  const records = readRecords(storage);
  if (!Object.hasOwn(records.hosts, hostKey)) return [];
  return Object.entries(records.hosts[hostKey] ?? {})
    .sort(([, current], [, next]) => next.openedAt - current.openedAt)
    .map(([questId]) => questId);
};
