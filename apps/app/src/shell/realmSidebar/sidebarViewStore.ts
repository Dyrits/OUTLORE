import { type DeviceStorage, deviceStorage } from "../../foundation/deviceStorage";

/** The two views of the wide sidebar's body (task 26). */
export type SidebarViewMode = "Outposts" | "Status";

/** Device storage key for the wide sidebar's chosen view (Outposts or Status). */
export const sidebarViewStorageKey = "outlore:sidebar-view-1";

/** Reads the wide sidebar's view choice from device storage; defaults to Outposts. */
export const readSidebarView = (storage: Pick<DeviceStorage, "getItem"> = deviceStorage): SidebarViewMode =>
  storage.getItem(sidebarViewStorageKey) === "Status" ? "Status" : "Outposts";

/** Saves the wide sidebar's view choice to device storage. */
export const saveSidebarView = (
  view: SidebarViewMode,
  storage: Pick<DeviceStorage, "setItem"> = deviceStorage,
): void => {
  storage.setItem(sidebarViewStorageKey, view);
};
