import { Option, Schema } from "effect";
import { type DeviceStorage, deviceStorage, readDeviceItem } from "../foundation/deviceStorage";
import { channelOf } from "./windowView";

// The Outpost the wide window's columns last stood on, remembered for each host and Realm (realm-workspaces, task 09):
// the window's Home opens on its channel, and on the Borderlands at a first start.

/** Storage key of the last Outpost: one JSON value for the whole device. */
export const lastOutpostStorageKey = "outlore:last-outpost-1";

/** The host and Realm whose last Outpost is remembered, as the place of an Outpost's view is keyed. */
export type HostRealm = { readonly hostKey: string; readonly realmId: string };

/** The Outpost remembered, as its channel was last shown; `id` null is the Borderlands. */
export type LastOutpost = { readonly id: string | null; readonly name: string };

const StoredEntry = Schema.Struct({
  hostKey: Schema.String,
  name: Schema.NullOr(Schema.String),
  outpostId: Schema.NullOr(Schema.String),
  realmId: Schema.String,
});

const decodeEntry = Schema.decodeUnknownOption(StoredEntry);

type Entry = {
  readonly hostKey: string;
  readonly name: string | null;
  readonly outpostId: string | null;
  readonly realmId: string;
};

// The device's own store, whose reads let a refusal through: a store that cannot say what it holds is not an empty
// one, or the next remember would replace every other host's and Realm's entry with the single new one.
const deviceEntryStorage: DeviceStorage = { ...deviceStorage, getItem: readDeviceItem };

const entryKeyOf = (place: HostRealm): string => JSON.stringify([place.hostKey, place.realmId]);

// An entry that does not decode is dropped, so one foreign entry never takes the others with it. Null means the store
// refused to be read, which is not the same as holding nothing.
const readEntries = (storage: DeviceStorage): ReadonlyArray<Entry> | null => {
  let text: string | null;
  try {
    text = storage.getItem(lastOutpostStorageKey);
  } catch {
    return null;
  }
  if (text === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const kept: Entry[] = [];
  for (const item of parsed) {
    const decoded = decodeEntry(item);
    if (Option.isSome(decoded)) kept.push(decoded.value);
  }
  return kept;
};

/** The Outpost the columns last stood on for that host and Realm, or null when none is remembered. */
export const readLastOutpost = (place: HostRealm, storage: DeviceStorage = deviceEntryStorage): LastOutpost | null => {
  const entry = readEntries(storage)?.find((each) => entryKeyOf(each) === entryKeyOf(place));
  return entry === undefined ? null : { id: entry.outpostId, name: entry.name ?? "Borderlands" };
};

const lastOutpostListeners = new Set<() => void>();
let lastOutpostRevision = 0;

/** Subscribes to updates written by `rememberLastOutpost`; returns an unsubscribe function. */
export const subscribeLastOutpost = (listener: () => void): (() => void) => {
  lastOutpostListeners.add(listener);
  return () => {
    lastOutpostListeners.delete(listener);
  };
};

/** Monotonic version incremented whenever `rememberLastOutpost` writes a new value. */
export const lastOutpostRevisionOf = (): number => lastOutpostRevision;

/** Remembers the Outpost the columns stand on for that host and Realm, replacing the earlier one; nothing is written where the store cannot be read. */
export const rememberLastOutpost = (
  place: HostRealm,
  outpost: LastOutpost,
  storage: DeviceStorage = deviceEntryStorage,
): void => {
  const entries = readEntries(storage);
  if (entries === null) return;
  const others = entries.filter((each) => entryKeyOf(each) !== entryKeyOf(place));
  storage.setItem(
    lastOutpostStorageKey,
    JSON.stringify([
      ...others,
      {
        hostKey: place.hostKey,
        name: outpost.id === null ? null : outpost.name,
        outpostId: outpost.id,
        realmId: place.realmId,
      },
    ]),
  );
  if (storage === deviceEntryStorage) {
    lastOutpostRevision += 1;
    for (const listener of lastOutpostListeners) listener();
  }
};

/**
 * The channel the wide window's Home stands on: the remembered Outpost while the listing still knows it, else the
 * Borderlands. While the listing loads the remembered name stands; an Outpost it no longer holds is gone.
 */
export const homeChannelOf = (
  remembered: LastOutpost | null,
  outposts: ReadonlyArray<{ readonly id: string; readonly name: string }> | null,
): { id: string | null; name: string } => {
  if (remembered === null || remembered.id === null) return channelOf(void 0, void 0);
  const known = outposts?.find((outpost) => outpost.id === remembered.id);
  if (known !== undefined) return { id: known.id, name: known.name };
  return outposts === null ? { id: remembered.id, name: remembered.name } : channelOf(void 0, void 0);
};
