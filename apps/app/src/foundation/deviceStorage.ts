// What this device keeps between launches, apart from pairings: the browser's own storage on web and the desktop.
// Reads and writes never throw: a full or private store leaves the app working on what it holds in memory.

/** A device-local store of text records. */
export type DeviceStorage = {
  readonly getItem: (key: string) => string | null;
  readonly removeItem: (key: string) => void;
  readonly setItem: (key: string, value: string) => void;
};

/** The browser's local storage, or nothing kept where it is missing or refuses. */
export const deviceStorage: DeviceStorage = {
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
