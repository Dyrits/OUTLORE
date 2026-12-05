import { deviceStorage, readDeviceItem } from "../../foundation/deviceStorage";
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
  /** The stored text, or null where there is none; throws when the store cannot be read. */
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
// storage does not exist. A refused write leaves the stored record as it was, but a refused read must be told apart
// from an empty store, or the next write would replace every record with one.
const deviceArrangementStorage: ArrangementStorage = { ...deviceStorage, getItem: readDeviceItem };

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

/** How many quests' records a host keeps: the store is one value on the phone, and every opened quest adds a record. */
export const maxRecordsPerHost = 200;

// Those who show a saved Arrangement hear that the store changed, since another part of the window writes it.
const listeners = new Set<() => void>();
let revision = 0;

/** Hears of each write to a store of Arrangements, until the returned function is called. */
export const subscribeArrangements = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** A number that rises with each write to a store of Arrangements. */
export const arrangementsRevision = (): number => revision;

// A store that cannot be read may hold any records, so nothing is written over it.
const unreadRecords: ArrangementRecords = { hosts: {}, isWritable: false };

// Every pane tree reads the store as it draws, so one stored text is decoded once and its records shared. The text is
// still read each time, so a write from elsewhere is seen and a refused read is never answered from what was read
// before.
let lastDecoded: { readonly records: ArrangementRecords; readonly text: string | null } | null = null;

const decodedOf = (text: string | null): ArrangementRecords => {
  if (lastDecoded === null || lastDecoded.text !== text) lastDecoded = { records: arrangementRecordsOf(text), text };
  return lastDecoded.records;
};

const readRecords = (storage: ArrangementStorage): ArrangementRecords => {
  try {
    return decodedOf(storage.getItem(arrangementStorageKey));
  } catch {
    return unreadRecords;
  }
};

const savedOf = (records: ArrangementRecords, hostKey: string, questId: string): SavedArrangement | null => {
  if (!Object.hasOwn(records.hosts, hostKey)) return null;
  const entries = records.hosts[hostKey];
  if (entries === undefined || !Object.hasOwn(entries, questId)) return null;
  return entries[questId] ?? null;
};

// The records of the quests opened longest ago go first, but never the one just written.
const boundedEntriesOf = (
  entries: Readonly<Record<string, SavedArrangement>>,
  keptQuestId: string,
): Readonly<Record<string, SavedArrangement>> => {
  const kept = Object.entries(entries)
    .filter(([questId]) => questId !== keptQuestId)
    .sort(([, current], [, next]) => next.openedAt - current.openedAt)
    .slice(0, maxRecordsPerHost - 1);
  const written = entries[keptQuestId];
  return Object.fromEntries(written === undefined ? kept : [...kept, [keptQuestId, written]]);
};

// A store this version cannot read is left as it is, since writing would lose what it holds. The records are the ones
// the caller decided from, so a read that failed then never writes as if the store had been empty.
const writeSaved = (
  storage: ArrangementStorage,
  records: ArrangementRecords,
  hostKey: string,
  questId: string,
  saved: SavedArrangement | null,
): void => {
  if (!records.isWritable) return;
  const current = Object.hasOwn(records.hosts, hostKey) ? (records.hosts[hostKey] ?? {}) : {};
  const entries = Object.fromEntries(Object.entries(current).filter(([entryQuestId]) => entryQuestId !== questId));
  const nextEntries = saved === null ? entries : boundedEntriesOf({ ...entries, [questId]: saved }, questId);
  const otherHosts = Object.fromEntries(Object.entries(records.hosts).filter(([entryHost]) => entryHost !== hostKey));
  const hosts = Object.keys(nextEntries).length === 0 ? otherHosts : { ...otherHosts, [hostKey]: nextEntries };
  storage.setItem(arrangementStorageKey, arrangementRecordsTextOf(hosts));
  revision += 1;
  for (const listener of listeners) listener();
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
  const records = readRecords(storage);
  const previous = savedOf(records, hostKey, questId);
  const saved = cleanedOf(panes, previous?.openedAt ?? updatedAt, updatedAt);
  writeSaved(storage, records, hostKey, questId, saved);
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
  const records = readRecords(storage);
  const previous = savedOf(records, hostKey, questId);
  if (previous !== null) {
    writeSaved(storage, records, hostKey, questId, { ...previous, openedAt });
    return;
  }
  if (fallbackPanes === null) return;
  writeSaved(storage, records, hostKey, questId, cleanedOf(fallbackPanes, openedAt, openedAt));
};

/** Removes one quest's saved arrangement for a host. */
export const removeArrangement = (
  hostKey: string,
  questId: string,
  storage: ArrangementStorage = deviceArrangementStorage,
): void => {
  const records = readRecords(storage);
  if (savedOf(records, hostKey, questId) !== null) writeSaved(storage, records, hostKey, questId, null);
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
