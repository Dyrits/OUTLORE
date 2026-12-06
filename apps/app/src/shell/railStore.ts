import { useSyncExternalStore } from "react";
import { clampRailWidth, readHidden, readRailWidth, rememberHidden, rememberRailWidth } from "./railStorage";

// What the docked rail is now, held in one place for the window's frame and the column host (realm-workspaces, review
// fix B): the host sits under the shell's children element, which React bails out on, so neither can hand the other
// the rail's hidden state or width through props. Both subscribe here, so one answer plans the sidebar and the columns.

/** The docked rail as the owner left it: whether it is hidden, and the width remembered for it, before any clamping. */
export type RailState = {
  readonly isHidden: boolean;
  /** The remembered width, which each reader holds within a quarter of its window. */
  readonly width: number;
};

/** Where the rail's state is kept between launches. */
export type RailMemory = {
  readonly readHidden: () => boolean;
  readonly readWidth: () => number;
  readonly rememberHidden: (isHidden: boolean) => void;
  readonly rememberWidth: (width: number) => void;
};

/** The store of the rail's state: read it, subscribe to it, and change it, which keeps the change where memory allows. */
export type RailStore = {
  readonly getState: () => RailState;
  /** Follows a drag of the rail's edge: readers see the width at once, and nothing is kept until `keepWidth`. */
  readonly dragWidth: (width: number) => void;
  /** Ends a drag: the width is kept for the next launch. */
  readonly keepWidth: (width: number) => void;
  readonly setHidden: (isHidden: boolean) => void;
  readonly subscribe: (listener: () => void) => () => void;
};

/** A store over a memory, read at first use; the state it hands out changes identity only when a value changes. */
export function createRailStore(memory: RailMemory): RailStore {
  let state: RailState | null = null;
  const listeners = new Set<() => void>();
  const getState = (): RailState => {
    if (state === null) state = { isHidden: memory.readHidden(), width: memory.readWidth() };
    return state;
  };
  const change = (next: Partial<RailState>) => {
    const before = getState();
    const after = { ...before, ...next };
    if (after.isHidden === before.isHidden && after.width === before.width) return;
    state = after;
    for (const listener of listeners) listener();
  };
  return {
    dragWidth: (width) => change({ width }),
    getState,
    keepWidth: (width) => {
      getState(); // read before the memory changes, so a first change is seen as one
      memory.rememberWidth(width);
      change({ width });
    },
    setHidden: (isHidden) => {
      getState();
      memory.rememberHidden(isHidden);
      change({ isHidden });
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The rail of this window, kept in the browser's storage where the platform allows. */
export const railStore = createRailStore({
  readHidden,
  readWidth: readRailWidth,
  rememberHidden,
  rememberWidth: rememberRailWidth,
});

/** The rail's state, read again whenever it changes. */
export const useRailState = (): RailState =>
  useSyncExternalStore(railStore.subscribe, railStore.getState, railStore.getState);

/** The rail's width held within a quarter of a window this wide. */
export const railWidthIn = (rail: RailState, windowWidth: number): number => clampRailWidth(rail.width, windowWidth);

/** Hides the docked rail, or shows it again; stable, so a hotkey and a button can hold it. */
export const toggleDockedRail = (): void => railStore.setHidden(!railStore.getState().isHidden);
