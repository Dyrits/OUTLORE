import { useSyncExternalStore } from "react";

// The owner's device preference for showing Realms in the Crest pill as Icons or Dots (CHG-0866).

const storageKey = "outlore:crest-pill";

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

const readStored = (): string | null => {
  try {
    return globalThis.localStorage?.getItem(storageKey) ?? null;
  } catch {
    return null;
  }
};

let current: CrestPillStyle = crestPillStyleOf(readStored());
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const readCurrent = (): CrestPillStyle => current;

/** Persists the chosen Crest pill style and notifies every subscribed view. */
export function chooseCrestPillStyle(style: CrestPillStyle): void {
  current = style;
  try {
    globalThis.localStorage?.setItem(storageKey, style);
  } catch {
    // Platforms without writable localStorage keep the in-memory preference for this session.
  }
  for (const listener of listeners) listener();
}

/** Reads the active Crest pill style and re-renders when the owner switches it. */
export const useCrestPillStyle = (): CrestPillStyle => useSyncExternalStore(subscribe, readCurrent, readCurrent);
