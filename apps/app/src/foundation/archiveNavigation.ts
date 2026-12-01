import type { QuestPlacement } from "@outlore/contracts";
import { createContext } from "react";

/** Successful archive actions return to their parent; cancelled or refused actions never call this boundary. */
export const ArchiveNavigation = createContext<{
  quest: (parent: QuestPlacement) => void;
  outpost: () => void;
}>({ outpost: () => {}, quest: () => {} });
