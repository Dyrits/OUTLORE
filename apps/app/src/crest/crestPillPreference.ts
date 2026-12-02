import { useSyncExternalStore } from "react";
import { type DeviceStorage, deviceStorage } from "../foundation/deviceStorage";

// The owner's device preference for showing Realms in the Crest pill as Icons or Dots (CHG-0866).
// It lives in the device's own store, the phone's secure store included, so it outlives a restart everywhere (CHG-0881).

/** The device storage key of the Crest pill style. */
export const crestPillStorageKey = "outlore:crest-pill";

/** The display styles available for the floating Crest pill. */
export const crestPillStyles = ["Icons", "Dots"] as const;

/** A display style for the floating Crest pill. */
export type CrestPillStyle = (typeof crestPillStyles)[number];

/** The default Crest pill display style when no preference is stored. */
export const defaultCrestPillStyle: CrestPillStyle = "Icons";

/** Parses a stored Crest pill preference value, falling back to Icons for missing or unknown values. */
export function crestPillStyleOf(stored: string | null): CrestPillStyle {
  return crestPillStyles.find((option) => option === stored) ?? defaultCrestPillStyle;
}

/** A Crest pill style kept in one store, with the views that follow it. */
export interface CrestPillPreference {
  readonly choose: (style: CrestPillStyle) => void;
  readonly read: () => CrestPillStyle;
  readonly subscribe: (listener: () => void) => () => void;
}

/** Creates the Crest pill style preference kept in `storage`. */
export function createCrestPillPreference(storage: Pick<DeviceStorage, "getItem" | "setItem">): CrestPillPreference {
  let current = crestPillStyleOf(storage.getItem(crestPillStorageKey));
  const listeners = new Set<() => void>();
  return {
    choose: (style) => {
      current = style;
      storage.setItem(crestPillStorageKey, style);
      for (const listener of listeners) listener();
    },
    read: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const devicePreference = createCrestPillPreference(deviceStorage);

/** Persists the chosen Crest pill style on this device and notifies every subscribed view. */
export const chooseCrestPillStyle = (style: CrestPillStyle): void => devicePreference.choose(style);

/** Reads the active Crest pill style and re-renders when the owner switches it. */
export const useCrestPillStyle = (): CrestPillStyle =>
  useSyncExternalStore(devicePreference.subscribe, devicePreference.read, devicePreference.read);
