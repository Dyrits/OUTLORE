import type { MissionId } from "@outlore/contracts";
import { type RefObject, useEffect, useRef } from "react";
import { restoredErrandOf } from "../errandMemory";
import type { ColumnMemoryInput } from "./columnMemoryInput";
import { errandReopened, type OutpostMemory } from "./outpostMemory";

// The quest's own read carries its errands, so the restore waits for it; a closed errand panel stays closed.
/** Opens a quest the owner chose on the errand left open in it on this device. */
export function useRestoredErrand(
  { missionId, onOpenThread, openCount, openThread, quest }: ColumnMemoryInput,
  /** Holds the place's view, and is told which errand the memory itself opens. */
  memory: RefObject<OutpostMemory>,
): void {
  const { detail, threads } = quest;
  const restoredAt = useRef<{ missionId: MissionId | null; openCount: number } | null>(null);
  useEffect(() => {
    if (missionId === null) return;
    if (openThread !== null) {
      restoredAt.current = { missionId, openCount };
      return;
    }
    const settled = restoredAt.current;
    if (settled !== null && settled.missionId === missionId && settled.openCount === openCount) return;
    if (detail === null) return;
    restoredAt.current = { missionId, openCount };
    const errand = restoredErrandOf(memory.current.view, missionId, threads);
    if (errand !== null) {
      memory.current = errandReopened(memory.current, errand);
      onOpenThread(errand);
    }
  }, [detail, memory, missionId, onOpenThread, openCount, openThread, threads]);
}
