import { type Arrangement, normalizeArrangement, paneIdsOf, pruneArrangement, type SplitAxis } from "./arrangement";

/** Versioned storage key holding per-host per-quest pane arrangements. */
export const arrangementStorageKey = "outlore:arrangements-1";

/** Persistence adapter for quest arrangements, backed by localStorage or an in-memory fake. */
export interface ArrangementStorage {
  readonly getItem: (key: string) => string | null;
  readonly removeItem: (key: string) => void;
  readonly setItem: (key: string, value: string) => void;
}

/** One persisted quest arrangement together with its pane recency and update timestamp. */
export type SavedArrangement = {
  readonly arrangement: Arrangement;
  readonly recency: ReadonlyArray<string>;
  readonly updatedAt: number;
};

type HostArrangementMap = Record<string, SavedArrangement>;

type StoredArrangementEnvelope = {
  readonly hosts: Record<string, HostArrangementMap>;
  readonly version: 1;
};

const browserArrangementStorage: ArrangementStorage = {
  getItem: (key) => {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  removeItem: (key) => {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {}
  },
  setItem: (key, value) => {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {}
  },
};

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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSplitAxis = (value: unknown): value is SplitAxis => value === "horizontal" || value === "vertical";

const decodeArrangement = (value: unknown): Arrangement | null => {
  if (!isRecord(value)) return null;
  if (value._tag === "Leaf") {
    return typeof value.paneId === "string" && value.paneId.length > 0 ? { _tag: "Leaf", paneId: value.paneId } : null;
  }
  if (value._tag === "Split") {
    if (!isSplitAxis(value.axis) || !Array.isArray(value.children) || !Array.isArray(value.weights)) return null;
    const children: Arrangement[] = [];
    for (const rawChild of value.children) {
      const child = decodeArrangement(rawChild);
      if (child === null) return null;
      children.push(child);
    }
    if (children.length === 0) return null;
    const weights: number[] = [];
    for (const rawWeight of value.weights) {
      if (typeof rawWeight !== "number" || !Number.isFinite(rawWeight) || rawWeight <= 0) return null;
      weights.push(rawWeight);
    }
    return normalizeArrangement({ _tag: "Split", axis: value.axis, children, weights });
  }
  return null;
};

const decodeSavedArrangement = (value: unknown): SavedArrangement | null => {
  if (!isRecord(value)) return null;
  const arrangement = decodeArrangement(value.arrangement);
  if (arrangement === null) return null;
  if (!Array.isArray(value.recency)) return null;
  const recency: string[] = [];
  for (const item of value.recency) {
    if (typeof item === "string" && item.length > 0) recency.push(item);
  }
  const updatedAt = typeof value.updatedAt === "number" && Number.isFinite(value.updatedAt) ? value.updatedAt : 0;
  return { arrangement, recency, updatedAt };
};

const readEnvelope = (storage: ArrangementStorage): StoredArrangementEnvelope => {
  const raw = storage.getItem(arrangementStorageKey);
  if (raw === null) return { hosts: {}, version: 1 };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { hosts: {}, version: 1 };
  }
  if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.hosts)) {
    return { hosts: {}, version: 1 };
  }
  const hosts: Record<string, HostArrangementMap> = {};
  for (const [hostKey, rawHost] of Object.entries(parsed.hosts)) {
    if (!isRecord(rawHost)) continue;
    const hostEntries: HostArrangementMap = {};
    for (const [questId, rawSaved] of Object.entries(rawHost)) {
      const saved = decodeSavedArrangement(rawSaved);
      if (saved !== null) hostEntries[questId] = saved;
    }
    hosts[hostKey] = hostEntries;
  }
  return { hosts, version: 1 };
};

const writeEnvelope = (storage: ArrangementStorage, envelope: StoredArrangementEnvelope): void => {
  storage.setItem(arrangementStorageKey, JSON.stringify(envelope));
};

/** Loads a quest's saved arrangement for a host, pruning any removed panes while preserving surviving shape. */
export const loadArrangement = (
  hostKey: string,
  questId: string,
  validPaneIds: ReadonlySet<string> | ReadonlyArray<string> | null = null,
  storage: ArrangementStorage = browserArrangementStorage,
): SavedArrangement | null => {
  const envelope = readEnvelope(storage);
  if (!Object.hasOwn(envelope.hosts, hostKey)) return null;
  const hostEntries = envelope.hosts[hostKey];
  if (hostEntries === undefined || !Object.hasOwn(hostEntries, questId)) return null;
  const saved = hostEntries[questId];
  if (saved === undefined) return null;

  const arrangement =
    validPaneIds !== null ? pruneArrangement(saved.arrangement, validPaneIds) : normalizeArrangement(saved.arrangement);
  if (arrangement === null) return null;

  const survivingIds = new Set(paneIdsOf(arrangement));
  const recency = saved.recency.filter((paneId) => survivingIds.has(paneId));
  return { arrangement, recency, updatedAt: saved.updatedAt };
};

/** Persists a quest's normalized arrangement and pane recency for a host. */
export const saveArrangement = (
  hostKey: string,
  questId: string,
  arrangement: Arrangement,
  recency: ReadonlyArray<string>,
  storage: ArrangementStorage = browserArrangementStorage,
  updatedAt = Date.now(),
): SavedArrangement => {
  const normalized = normalizeArrangement(arrangement);
  const survivingIds = new Set(paneIdsOf(normalized));
  const cleanRecency = recency.filter((paneId) => survivingIds.has(paneId));
  const saved: SavedArrangement = {
    arrangement: normalized,
    recency: cleanRecency,
    updatedAt,
  };
  const envelope = readEnvelope(storage);
  const currentHost = Object.hasOwn(envelope.hosts, hostKey) ? (envelope.hosts[hostKey] ?? {}) : {};
  const nextEnvelope: StoredArrangementEnvelope = {
    hosts: {
      ...envelope.hosts,
      [hostKey]: {
        ...currentHost,
        [questId]: saved,
      },
    },
    version: 1,
  };
  writeEnvelope(storage, nextEnvelope);
  return saved;
};

/** Removes one quest's saved arrangement for a host. */
export const removeArrangement = (
  hostKey: string,
  questId: string,
  storage: ArrangementStorage = browserArrangementStorage,
): void => {
  const envelope = readEnvelope(storage);
  if (!Object.hasOwn(envelope.hosts, hostKey)) return;
  const currentHost = envelope.hosts[hostKey];
  if (currentHost === undefined || !Object.hasOwn(currentHost, questId)) return;

  const nextHostEntries: HostArrangementMap = {};
  for (const [entryQuestId, saved] of Object.entries(currentHost)) {
    if (entryQuestId !== questId) nextHostEntries[entryQuestId] = saved;
  }
  const nextHosts: Record<string, HostArrangementMap> = { ...envelope.hosts };
  if (Object.keys(nextHostEntries).length === 0) {
    delete nextHosts[hostKey];
  } else {
    nextHosts[hostKey] = nextHostEntries;
  }
  writeEnvelope(storage, { hosts: nextHosts, version: 1 });
};

/** Lists quest identifiers for one host ordered from most recently updated to oldest. */
export const listRecentQuestIds = (
  hostKey: string,
  storage: ArrangementStorage = browserArrangementStorage,
): ReadonlyArray<string> => {
  const envelope = readEnvelope(storage);
  if (!Object.hasOwn(envelope.hosts, hostKey)) return [];
  const hostEntries = envelope.hosts[hostKey];
  if (hostEntries === undefined) return [];
  return Object.entries(hostEntries)
    .sort((left, right) => right[1].updatedAt - left[1].updatedAt)
    .map(([questId]) => questId);
};
