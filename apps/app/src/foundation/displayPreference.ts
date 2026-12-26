import { useSyncExternalStore } from "react";
import { deviceStorage } from "./deviceStorage";
import { type Density, densityOf, type TextSize, textSizeOf } from "./displayPreferenceRules";

// The owner's text size and density, kept on the device like the sidebar's mode: they suit a screen, not a Realm.

const textSizeKey = "outlore:text-size";
const densityKey = "outlore:density";

type Preference = { readonly density: Density; readonly textSize: TextSize };

let current: Preference = {
  density: densityOf(deviceStorage.getItem(densityKey)),
  textSize: textSizeOf(deviceStorage.getItem(textSizeKey)),
};
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const change = (next: Preference) => {
  current = next;
  for (const listener of listeners) listener();
};

/** Keeps the text size and sets the app in it at once. */
export const chooseTextSize = (textSize: TextSize) => {
  deviceStorage.setItem(textSizeKey, textSize);
  change({ ...current, textSize });
};

/** Keeps the density and shows it at once. */
export const chooseDensity = (density: Density) => {
  deviceStorage.setItem(densityKey, density);
  change({ ...current, density });
};

/** The owner's text size and density; the component draws again when either is chosen. */
export const useDisplayPreference = (): Preference =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
