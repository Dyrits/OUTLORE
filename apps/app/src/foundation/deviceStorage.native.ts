import { deleteItemAsync, getItem, setItem } from "expo-secure-store";
import { secureKeyOf } from "./deviceStorageKeys";

// What the phone keeps between launches, apart from pairings: its secure store, which has synchronous reads and writes.
// The store's reads and writes never throw, as on web.

/** A device-local store of text records. */
export type DeviceStorage = {
  readonly getItem: (key: string) => string | null;
  readonly removeItem: (key: string) => void;
  readonly setItem: (key: string, value: string) => void;
};

/** The text of a record in the phone's secure store, null where there is none; throws when the read is refused. */
export const readDeviceItem = (key: string): string | null => {
  const value = getItem(secureKeyOf(key));
  return value === "" ? null : value;
};

/** Writes a record in the phone's secure store; throws when the store refuses it. */
export const writeDeviceItem = (key: string, value: string): void => setItem(secureKeyOf(key), value);

/** The phone's secure store, with keys it accepts. */
export const deviceStorage: DeviceStorage = {
  getItem: (key) => {
    try {
      return readDeviceItem(key);
    } catch {
      return null;
    }
  },
  removeItem: (key) => {
    try {
      // Emptied first, which reads back as absent, as the store deletes only asynchronously.
      setItem(secureKeyOf(key), "");
      deleteItemAsync(secureKeyOf(key)).catch(() => void 0);
    } catch {
      // Nothing to undo: the record stays as it was.
    }
  },
  setItem: (key, value) => {
    try {
      writeDeviceItem(key, value);
    } catch {
      // A refused write keeps the change in memory only.
    }
  },
};
