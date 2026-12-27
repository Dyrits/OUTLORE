import { isPhoneListPlace, type Place } from "./placeCatalog";
import type { windowViewOf } from "./windowView";

// Which of the window's layers are mounted, shown or parked, and what lies over them. The wide and narrow screens only
// draw what these say, so a new covering screen is added here.

/** The window's destination and conversation, as the layers are worked out from them. */
export type LayeredView = Pick<
  ReturnType<typeof windowViewOf>,
  "channel" | "isErrandStarterOpen" | "openMission" | "place" | "quest" | "ritualForm"
>;

/** A layer that stays mounted: shown, or parked out of sight with its drafts and folds kept. */
export type Layer = { readonly isShown: boolean };

/** What lies over the layers that stay mounted: a place's screen, the Ritual form, or nothing. */
export type Cover = Place | "RitualForm" | null;

/** The wide window: the columns, where a channel, a quest or Home stands on them, and what covers them. */
export type WideLayers = { readonly columns: Layer | null; readonly cover: Cover };

/** The narrow window: the channel and the quest's conversation, the New errand starter, and what covers them. */
export type NarrowLayers = {
  readonly channel: Layer | null;
  readonly cover: Cover;
  readonly isErrandStarterShown: boolean;
  readonly quest: Layer | null;
};

/**
 * The wide window's layers. The Workshop and a place opened over a quest or channel park the columns, which wait as they
 * were and come back (CHG-0563); the Ritual form covers the conversation area the same way (CHG-0643).
 */
export const wideLayersOf = (view: LayeredView): WideLayers => {
  const hasForm = view.ritualForm !== null;
  // The wide window's Home is the columns, on the last Outpost's channel, else the Borderlands (task 09). A window
  // widened on one of the phone's lists shows Home, which holds what that list did.
  const isHome = view.place === "Home" || isPhoneListPlace(view.place);
  const isOnColumns = view.quest !== null || view.channel !== null || isHome;
  if (!isOnColumns) return { columns: null, cover: hasForm ? "RitualForm" : view.place };
  const isUnderPlace = view.place !== "Channel" && !isHome && view.openMission === null;
  return {
    columns: { isShown: !isUnderPlace && !hasForm },
    cover: hasForm ? "RitualForm" : isUnderPlace ? view.place : null,
  };
};

/**
 * The narrow window's layers. The channel stays mounted beneath its quest and the places, and the quest beneath the
 * Ritual form and the New errand starter (CHG-0643, CHG-0773). The form stands over the starter.
 */
export const narrowLayersOf = (view: LayeredView): NarrowLayers => {
  const hasForm = view.ritualForm !== null;
  const hasQuest = view.openMission !== null;
  const isStartingHere = view.isErrandStarterOpen && hasQuest;
  const isOnChannel = view.channel !== null && view.place === "Channel";
  return {
    channel: view.channel === null ? null : { isShown: isOnChannel && !hasQuest && !hasForm },
    cover: hasForm ? "RitualForm" : hasQuest || isOnChannel ? null : view.place,
    isErrandStarterShown: isStartingHere && !hasForm,
    quest: hasQuest ? { isShown: !hasForm && !isStartingHere } : null,
  };
};
