import { useSyncExternalStore } from "react";
import type { SavedArrangement } from "./arrangementRecord";
import { arrangementsRevision, loadArrangement, subscribeArrangements } from "./arrangementStore";

/** The Arrangement this device keeps for a quest, read again after each change to the device's store. */
export function useSavedArrangement(hostKey: string, questId: string): SavedArrangement | null {
  useSyncExternalStore(subscribeArrangements, arrangementsRevision, arrangementsRevision);
  return loadArrangement(hostKey, questId);
}
