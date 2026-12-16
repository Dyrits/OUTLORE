import { useLayoutEffect, useSyncExternalStore } from "react";

// What the top bar's Equal widths button reads while the columns show: the top bar stands beside the columns, not
// inside them, so the column host publishes the button's action and the top bar draws it.

/** The Equal widths button as the top bar shows it: what a press does. */
export type EqualWidthsButton = {
  /** Resets column widths to equal shares in the Islands top bar while two or more columns show. */
  readonly onEqualize: () => void;
};

let current: EqualWidthsButton | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Publishes the Equal widths button for the top bar to draw; the column host owns it, and null takes it away. */
export const publishEqualWidthsButton = (button: EqualWidthsButton | null): void => {
  current = button;
  for (const listener of listeners) listener();
};

/**
 * Publishes the column host's Equal widths action while its columns are in view and the action applies, and takes it
 * away while they are parked or it does not.
 */
export function usePublishedEqualWidthsButton({
  isParked,
  onEqualize,
}: {
  readonly isParked: boolean;
  readonly onEqualize: (() => void) | undefined;
}): void {
  useLayoutEffect(() => {
    if (isParked || onEqualize === undefined) {
      publishEqualWidthsButton(null);
      return;
    }
    publishEqualWidthsButton({ onEqualize });
    return () => publishEqualWidthsButton(null);
  }, [isParked, onEqualize]);
}

/** The Equal widths button, or null while the columns do not show or it does not apply; the top bar draws it. */
export const useEqualWidthsButton = (): EqualWidthsButton | null =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
