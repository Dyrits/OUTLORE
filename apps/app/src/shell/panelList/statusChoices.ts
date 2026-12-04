import type { MissionState } from "@outlore/contracts";
import { useSyncExternalStore } from "react";
import { type DeviceStorage, deviceStorage } from "../../foundation/deviceStorage";
import { statusOrder } from "./statusGroups";

// The statuses the owner shows and folds in each panel list, kept in the device's own store.

/** The device storage key of every panel list's choices. */
export const statusChoicesStorageKey = "outlore:panel-list-1";

const listNames = ["sidebar", "quests", "errands"] as const;

/** A panel list that keeps choices of its own. */
export type PanelListName = (typeof listNames)[number];

/** The statuses one panel list shows, and those whose groups it keeps folded. */
export type StatusChoices = {
  readonly shown: ReadonlyArray<MissionState>;
  readonly folded: ReadonlyArray<MissionState>;
};

/** What a list shows before the owner chooses: every status but Archived, with Fulfilled folded. */
export const defaultStatusChoices: StatusChoices = {
  folded: ["Fulfilled"],
  shown: statusOrder.filter((status) => status !== "Archived"),
};

/** The statuses with `status` taken out where it is among them, and added where it is not. */
export const toggledStatusesOf = (
  statuses: ReadonlyArray<MissionState>,
  status: MissionState,
): ReadonlyArray<MissionState> =>
  statuses.includes(status) ? statuses.filter((other) => other !== status) : [...statuses, status];

const fieldOf = (record: unknown, name: string): unknown =>
  typeof record === "object" && record !== null && Object.hasOwn(record, name) ? Reflect.get(record, name) : null;

const statusesOf = (stored: unknown, fallback: ReadonlyArray<MissionState>): ReadonlyArray<MissionState> =>
  Array.isArray(stored) ? statusOrder.filter((status) => stored.includes(status)) : fallback;

const recordOf = (stored: string | null): unknown => {
  try {
    return JSON.parse(stored ?? "null");
  } catch {
    return null;
  }
};

/** One list's choices as read from the stored text; whatever is missing or unreadable keeps its default. */
export const statusChoicesOf = (stored: string | null, listName: PanelListName): StatusChoices => {
  const list = fieldOf(recordOf(stored), listName);
  return {
    folded: statusesOf(fieldOf(list, "folded"), defaultStatusChoices.folded),
    shown: statusesOf(fieldOf(list, "shown"), defaultStatusChoices.shown),
  };
};

/** The panel lists' choices kept in one store, with the views that follow them. */
export interface StatusChoicesStore {
  readonly choose: (listName: PanelListName, choices: StatusChoices) => void;
  readonly read: (listName: PanelListName) => StatusChoices;
  readonly subscribe: (listener: () => void) => () => void;
}

/** Creates the panel lists' choices kept in `storage`. */
export const createStatusChoicesStore = (storage: Pick<DeviceStorage, "getItem" | "setItem">): StatusChoicesStore => {
  const stored = storage.getItem(statusChoicesStorageKey);
  const current = {
    errands: statusChoicesOf(stored, "errands"),
    quests: statusChoicesOf(stored, "quests"),
    sidebar: statusChoicesOf(stored, "sidebar"),
  } satisfies Record<PanelListName, StatusChoices>;
  const listeners = new Set<() => void>();
  return {
    choose: (listName, choices) => {
      current[listName] = choices;
      storage.setItem(statusChoicesStorageKey, JSON.stringify(current));
      for (const listener of listeners) listener();
    },
    read: (listName) => current[listName],
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

const deviceChoices = createStatusChoicesStore(deviceStorage);

/** Keeps one list's choices on this device and shows them at once. */
export const chooseStatusChoices = (listName: PanelListName, choices: StatusChoices): void =>
  deviceChoices.choose(listName, choices);

/** One list's choices on this device; the component draws again when they change. */
export const useStatusChoices = (listName: PanelListName): StatusChoices => {
  const read = () => deviceChoices.read(listName);
  return useSyncExternalStore(deviceChoices.subscribe, read, read);
};
