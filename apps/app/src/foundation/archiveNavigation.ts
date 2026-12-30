import type { MissionId, QuestPlacement } from "@outlore/contracts";
import { createContext } from "react";

/**
 * Successful archive actions return to their parent; cancelled or refused actions never call this boundary. A quest
 * named as `left` is left only while the window still shows it.
 */
export const ArchiveNavigation = createContext<{
  quest: (parent: QuestPlacement, left?: MissionId) => void;
  outpost: () => void;
}>({ outpost: () => {}, quest: () => {} });
