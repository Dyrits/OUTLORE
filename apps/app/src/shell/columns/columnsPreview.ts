import { useSyncExternalStore } from "react";
import { deviceStorage } from "../../foundation/deviceStorage";

// The development switch that stands the three columns in the wide window (realm-workspaces): the owner sets it in the
// window's developer tools and reloads, until the columns replace the panes for good (task 09).

/** The device key that says the wide window shows the columns. */
const storageKey = "outlore:columns-preview";

let current = deviceStorage.getItem(storageKey) === "1";
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Reads the switch again where the device keeps it, and redraws what reads it; nothing else turns the columns on. */
export const chooseColumnsPreview = (isOn: boolean): void => {
  deviceStorage.setItem(storageKey, isOn ? "1" : "0");
  current = isOn;
  for (const listener of listeners) listener();
};

/** Whether the wide window shows the three columns in place of the pane tree, until they replace it (task 09). */
export const useColumnsPreview = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
