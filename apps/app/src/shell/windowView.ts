import type { MissionId } from "@outlore/contracts";
import { isWorkshopOpenOf, type Location } from "./location";
import { isPhoneListPlace } from "./placeCatalog";

/**
 * Whether the current destination owns the conversation area of the wide window: a channel, an open quest, and Home,
 * which is the stage on the last Outpost's channel (task 09), as is one of the phone's lists in a window that was
 * widened on it. The stage's panes draw an island each, so the frame must not wrap them in one more: that would show its panel
 * color, hairline and shadow in the gaps between them.
 */
export const hasConversationPanes = ({ openMission, place }: Pick<Location, "openMission" | "place">): boolean =>
  place === "Channel" || place === "Home" || isPhoneListPlace(place) || openMission !== null;

/** An outpost channel or the Borderlands when no outpost is selected. */
export const channelOf = (id: string | null | undefined, name: string | null | undefined) => ({
  id: id ?? null,
  name: name ?? "Borderlands",
});

const errandsRequestOf = ({ listRequest }: Location) => (listRequest?.tab === "errands" ? listRequest : null);

const questOf = (location: Location, openMission: MissionId) => ({
  errandOpenCount: location.errandOpenCount,
  errandsRequest: errandsRequestOf(location),
  openCount: location.openCount,
  openMission,
  openThread: location.openThread,
});

/** The quest the window stands on: the open one, else the one waiting behind the Workshop. */
const standingQuestOf = (location: Location, workshopReturn: Location | null) => {
  if (location.openMission !== null) return questOf(location, location.openMission);
  return workshopReturn?.openMission == null ? null : questOf(workshopReturn, workshopReturn.openMission);
};

/** Which conversations the page shows or keeps mounted behind the Workshop. */
export const windowViewOf = (location: Location) => {
  const workshopReturn = isWorkshopOpenOf(location) ? location.workshopReturn : null;
  const channel = location.place === "Channel" ? location : workshopReturn?.place === "Channel" ? workshopReturn : null;
  return {
    channel:
      channel === null
        ? null
        : {
            ...channelOf(channel.listedOutpost?.id, channel.listedOutpost?.name),
            questsRequest: channel.listRequest?.tab === "quests" ? channel.listRequest : null,
          },
    channelRequest: location.channelRequest,
    errandsRequest: errandsRequestOf(location),
    isErrandStarterOpen: location.isErrandStarterOpen,
    isPermissionsOpen: location.isPermissionsOpen,
    listedOutpost: location.listedOutpost,
    openCount: location.openCount,
    openMission: location.openMission,
    openThread: location.openThread,
    place: location.place,
    quest: standingQuestOf(location, workshopReturn),
    questReturn: location.questReturn,
    // The Ritual form covering the conversation area (CHG-0643), kept apart from the panes it opens over.
    ritualForm: location.ritualForm,
    selectedMission: location.selectedMission,
    settingsSection: location.settingsSection,
  };
};
