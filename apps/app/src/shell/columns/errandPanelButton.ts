import { useLayoutEffect, useSyncExternalStore } from "react";

// What the top bar's errand button reads while the columns show (realm-workspaces, task 07): the top bar stands beside
// the columns, not inside them, so the column host publishes the errand panel's own button and the top bar draws it.

/** The errand panel's button as the top bar shows it: what it reads of the errand column, and what a press does. */
export type ErrandPanelButton = {
  /** Whether the errand column shows, which says whether the button reads Hide or Show. */
  readonly isShown: boolean;
  /** Whether an errand of the open quest needs the owner, the button's dot. */
  readonly needsOwner: boolean;
  /** Resets column widths to equal shares in the Islands top bar while two or more columns show. */
  readonly onEqualizeWidths?: (() => void) | undefined;
  /** Closes the errand panel while its column shows, and brings it back as it was left otherwise. */
  readonly onToggle: () => void;
};

let current: ErrandPanelButton | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Publishes the errand panel's button for the top bar to draw; the column host owns it, and null takes it away. */
export const publishErrandPanelButton = (button: ErrandPanelButton | null): void => {
  current = button;
  for (const listener of listeners) listener();
};

/** Publishes the column host's errand button while its columns are in view, and takes it away while they are parked. */
export function usePublishedErrandPanelButton({
  isParked,
  isShown,
  needsOwner,
  onEqualizeWidths,
  onToggle,
}: ErrandPanelButton & { readonly isParked: boolean }): void {
  useLayoutEffect(() => {
    if (isParked) {
      publishErrandPanelButton(null);
      return;
    }
    publishErrandPanelButton({ isShown, needsOwner, onEqualizeWidths, onToggle });
    return () => publishErrandPanelButton(null);
  }, [isParked, isShown, needsOwner, onEqualizeWidths, onToggle]);
}

/** The errand panel's button, or null while the columns do not show; the top bar draws it at its right end. */
export const useErrandPanelButton = (): ErrandPanelButton | null =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => current,
  );
