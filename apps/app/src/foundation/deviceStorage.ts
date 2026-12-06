// What this device keeps between launches, apart from pairings: the browser's own storage on web and the desktop.
// The store's reads and writes never throw: a full or private store leaves the app working on what it holds in memory.

/** A device-local store of text records. */
export type DeviceStorage = {
  readonly getItem: (key: string) => string | null;
  readonly removeItem: (key: string) => void;
  readonly setItem: (key: string, value: string) => void;
};

/** The text of a record in the browser's local storage, null where there is none; throws when the read is refused. */
export const readDeviceItem = (key: string): string | null => globalThis.localStorage?.getItem(key) ?? null;

/** Writes a record in the browser's local storage; throws when the store refuses or is absent. */
export const writeDeviceItem = (key: string, value: string): void => {
  if (globalThis.localStorage === undefined) throw new Error("Storage is unavailable.");
  globalThis.localStorage.setItem(key, value);
};

/** The browser's local storage, or nothing kept where it is missing or refuses. */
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
      globalThis.localStorage?.removeItem(key);
    } catch {
      // Nothing to undo: the record stays as it was.
    }
  },
  setItem: (key, value) => {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // A full or private store keeps the change in memory only.
    }
  },
};
