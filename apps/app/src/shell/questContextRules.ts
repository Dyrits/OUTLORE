import type { MissionSummary } from "@outlore/contracts";
import type { Destination } from "../quests/questMove";
import type { MenuAction } from "../ui/actionMenu";
import { questMenuActionsOf } from "./channelListRules";

/** What a secondary click on a quest's row offers. The rows it serves list no archived quest. */
export const questContextActionsOf = (
  quest: Pick<MissionSummary, "isEmpty" | "state">,
  destinations: ReadonlyArray<Destination>,
  act: {
    readonly archive: () => void;
    readonly markDone: () => void;
    readonly markNotDone: () => void;
    readonly move: (destination: Destination) => void;
    readonly open: () => void;
    readonly rename: () => void;
  },
): MenuAction[] => {
  const open = { label: "Open", onPress: act.open };
  const [done, remove] = questMenuActionsOf(quest, act);
  return [
    open,
    { label: "Rename…", onPress: act.rename },
    done,
    ...destinations.map((destination, index) => ({
      key: `move:${destination.id ?? "borderlands"}`,
      label: `Move to ${destination.name}`,
      onPress: () => act.move(destination),
      startsGroup: index === 0,
    })),
    { ...remove, startsGroup: true },
  ];
};
