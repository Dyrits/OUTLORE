import { deleteItemAsync, getItem, setItem } from "expo-secure-store";
import { secureKeyOf } from "./deviceStorageKeys";

// What the phone keeps between launches, apart from pairings: its secure store, which has synchronous reads and writes.
// Reads and writes never throw, as on web.

/** A device-local store of text records. */
export type DeviceStorage = {
  readonly getItem: (key: string) => string | null;
  readonly removeItem: (key: string) => void;
  readonly setItem: (key: string, value: string) => void;
};

/** The phone's secure store, with keys it accepts. */
export const deviceStorage: DeviceStorage = {
  getItem: (key) => {
    try {
      const value = getItem(secureKeyOf(key));
      return value === "" ? null : value;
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
      setItem(secureKeyOf(key), value);
    } catch {
      // A refused write keeps the change in memory only.
    }
  },
};
