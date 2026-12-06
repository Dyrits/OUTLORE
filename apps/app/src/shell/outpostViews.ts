import { Option, Schema } from "effect";
import { type DeviceStorage, deviceStorage, readDeviceItem } from "../foundation/deviceStorage";

// What each Outpost, and each Realm's Borderlands, had open on this device, and the quests each host opened lately.
// Pressing an Outpost restores it as it was left, also after a restart (specification: Outposts come back as left).

/** Storage key of the saved views and recently opened quests: one JSON value for the whole device. */
export const outpostViewsStorageKey = "outlore:outpost-views-1";

/** Storage key of whether the errand panel is open: `"1"` or `"0"`, one choice for the whole device. */
export const errandPanelStorageKey = "outlore:errand-panel-1";

/** How many recently opened quests a host keeps; the oldest drops out first. */
export const maxRecentQuestsPerHost = 200;

/** Where a view belongs: an Outpost of a Realm on a host, or the Borderlands of that Realm (`outpostId` null). */
export type Place = { readonly hostKey: string; readonly realmId: string; readonly outpostId: string | null };

/** What one Outpost, or the Borderlands, has open: its quest, its panels and tabs, and each quest's open errand. */
export type OutpostView = {
  readonly questId: string | null;
  readonly isQuestPanelShown: boolean;
  readonly foldedColumns: ReadonlyArray<"channel" | "quest">;
  readonly lastPanel: "quest" | "errand";
  readonly errandByQuest: Readonly<Record<string, string>>;
  readonly channelTab: string | null;
  readonly questTab: string | null;
};

/** The view of a place nothing was saved for: no quest open, the quest panel shown, and nothing folded. */
export const defaultOutpostView: OutpostView = {
  channelTab: null,
  errandByQuest: {},
  foldedColumns: [],
  isQuestPanelShown: true,
  lastPanel: "quest",
  questId: null,
  questTab: null,
};

// The device's own store, which ignores refused writes. Reads are not wrapped in the store's catch-all: a refused read
// must be told apart from an empty store, or the next save would replace every view saved so far.
const deviceViewStorage: DeviceStorage = { ...deviceStorage, getItem: readDeviceItem };

/** Creates an isolated in-memory store for tests, which keeps what is written for the life of the fake. */
export const createMemoryViewStorage = (): DeviceStorage => {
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

const ColumnName = Schema.Literals(["channel", "quest"]);
const PanelName = Schema.Literals(["quest", "errand"]);

const StoredPlace = Schema.Struct({
  hostKey: Schema.String,
  outpostId: Schema.NullOr(Schema.String),
  realmId: Schema.String,
});

const StoredView = Schema.Struct({
  channelTab: Schema.NullOr(Schema.String),
  errandByQuest: Schema.Record(Schema.String, Schema.String),
  foldedColumns: Schema.Array(ColumnName),
  isQuestPanelShown: Schema.Boolean,
  lastPanel: PanelName,
  questId: Schema.NullOr(Schema.String),
  questTab: Schema.NullOr(Schema.String),
});

const StoredViewEntry = Schema.Struct({ place: StoredPlace, view: StoredView });
const StoredRecentEntry = Schema.Struct({ hostKey: Schema.String, questIds: Schema.Array(Schema.String) });
const StoredRoot = Schema.Struct({ recent: Schema.Array(Schema.Unknown), views: Schema.Array(Schema.Unknown) });

const decodeRoot = Schema.decodeUnknownOption(StoredRoot);
const decodeViewEntry = Schema.decodeUnknownOption(StoredViewEntry);
const decodeRecentEntry = Schema.decodeUnknownOption(StoredRecentEntry);

type ViewEntry = { readonly place: Place; readonly view: OutpostView };
type RecentEntry = { readonly hostKey: string; readonly questIds: ReadonlyArray<string> };

// `isWritable` is false when the store refused to be read: what it holds is then unknown, so nothing is written over it.
type ViewState = {
  readonly entries: ReadonlyArray<ViewEntry>;
  readonly isWritable: boolean;
  readonly recent: ReadonlyArray<RecentEntry>;
};

const emptyState: ViewState = { entries: [], isWritable: true, recent: [] };
const unreadState: ViewState = { entries: [], isWritable: false, recent: [] };

// An entry that does not decode is dropped, so one foreign entry never takes the others with it.
const decodedEach = <Decoded>(
  decode: (input: unknown) => Option.Option<Decoded>,
  items: ReadonlyArray<unknown>,
): ReadonlyArray<Decoded> => {
  const kept: Decoded[] = [];
  for (const item of items) {
    const decoded = decode(item);
    if (Option.isSome(decoded)) kept.push(decoded.value);
  }
  return kept;
};

const readState = (storage: DeviceStorage): ViewState => {
  let text: string | null;
  try {
    text = storage.getItem(outpostViewsStorageKey);
  } catch {
    return unreadState;
  }
  if (text === null) return emptyState;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return emptyState;
  }
  const root = decodeRoot(parsed);
  if (Option.isNone(root)) return emptyState;
  return {
    entries: decodedEach(decodeViewEntry, root.value.views),
    isWritable: true,
    recent: decodedEach(decodeRecentEntry, root.value.recent),
  };
};

const writeState = (storage: DeviceStorage, state: ViewState): boolean => {
  if (!state.isWritable) return false;
  try {
    storage.setItem(outpostViewsStorageKey, JSON.stringify({ recent: state.recent, views: state.entries }));
    return true;
  } catch {
    return false;
  }
};

const placeKeyOf = (place: Place): string => JSON.stringify([place.hostKey, place.realmId, place.outpostId]);

/** The view a place had open on this device, or the default view when none was saved or the store cannot be read. */
export const loadOutpostView = (place: Place, storage: DeviceStorage = deviceViewStorage): OutpostView => {
  const key = placeKeyOf(place);
  return readState(storage).entries.find((entry) => placeKeyOf(entry.place) === key)?.view ?? defaultOutpostView;
};

/** Saves what a place has open, replacing its earlier view; nothing is written where the store cannot be read. */
export const saveOutpostView = (place: Place, view: OutpostView, storage: DeviceStorage = deviceViewStorage): void => {
  const state = readState(storage);
  const key = placeKeyOf(place);
  const others = state.entries.filter((entry) => placeKeyOf(entry.place) !== key);
  const placeCopy = { hostKey: place.hostKey, outpostId: place.outpostId, realmId: place.realmId };
  writeState(storage, { ...state, entries: [...others, { place: placeCopy, view }] });
};

const listRecentQuestIdsOf = (state: ViewState, hostKey: string): ReadonlyArray<string> =>
  state.recent.find((entry) => entry.hostKey === hostKey)?.questIds ?? [];

/** Puts a quest at the front of a host's recently opened quests, dropping its earlier place in the list; returns whether the write succeeded. */
export const recordRecentQuest = (
  hostKey: string,
  questId: string,
  storage: DeviceStorage = deviceViewStorage,
): boolean => {
  const state = readState(storage);
  const earlier = listRecentQuestIdsOf(state, hostKey).filter((entryQuestId) => entryQuestId !== questId);
  const questIds = [questId, ...earlier].slice(0, maxRecentQuestsPerHost);
  const others = state.recent.filter((entry) => entry.hostKey !== hostKey);
  return writeState(storage, { ...state, recent: [...others, { hostKey, questIds }] });
};

/**
 * Merges legacy recent quests (given oldest-first per host) behind any newer recents already stored for each host,
 * preserving newest-first order within the legacy history in one atomic write; returns whether the write succeeded.
 */
export const mergeLegacyRecentQuests = (
  hosts: ReadonlyArray<{ readonly hostKey: string; readonly quests: ReadonlyArray<string> }>,
  storage: DeviceStorage = deviceViewStorage,
): boolean => {
  if (hosts.length === 0) return true;
  const state = readState(storage);
  if (!state.isWritable) return false;
  let recent = state.recent;
  for (const { hostKey, quests } of hosts) {
    const existing = recent.find((entry) => entry.hostKey === hostKey)?.questIds ?? [];
    const seen = new Set(existing);
    const appended: string[] = [];
    for (let index = quests.length - 1; index >= 0; index -= 1) {
      const questId = quests[index];
      if (questId === undefined || seen.has(questId)) continue;
      seen.add(questId);
      appended.push(questId);
    }
    const questIds = [...existing, ...appended].slice(0, maxRecentQuestsPerHost);
    recent = [...recent.filter((entry) => entry.hostKey !== hostKey), { hostKey, questIds }];
  }
  return writeState(storage, { ...state, recent });
};

/** A host's recently opened quest ids, the newest first, without repeats; empty when none or the store cannot be read. */
export const listRecentQuestIds = (
  hostKey: string,
  storage: DeviceStorage = deviceViewStorage,
): ReadonlyArray<string> => listRecentQuestIdsOf(readState(storage), hostKey);

const readText = (storage: DeviceStorage, key: string): string | null => {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
};

/** Whether the errand panel is open on this device; closed when nothing was saved or the store cannot be read. */
export const readErrandPanelOpen = (storage: DeviceStorage = deviceViewStorage): boolean =>
  readText(storage, errandPanelStorageKey) === "1";

/** Saves whether the errand panel is open, for every Outpost and quest on this device. */
export const rememberErrandPanelOpen = (isOpen: boolean, storage: DeviceStorage = deviceViewStorage): void => {
  storage.setItem(errandPanelStorageKey, isOpen ? "1" : "0");
};
