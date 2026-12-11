import type { MissionId, ThreadId } from "@outlore/contracts";
import { type RefObject, useEffect, useRef } from "react";
import { restoredErrandOf } from "../errandMemory";
import type { OutpostView } from "../outpostViews";
import type { ColumnMemoryInput } from "./columnMemoryInput";

// The quest's own read carries its errands, so the restore waits for it; a closed errand panel stays closed.
/** Opens a quest the owner chose on the errand left open in it on this device. */
export function useRestoredErrand(
  { missionId, onOpenThread, openCount, openThread, quest }: ColumnMemoryInput,
  viewRef: RefObject<OutpostView>,
  /** Told which errand the memory itself opens, so that the opening unfolds nothing. */
  restoringErrand: RefObject<ThreadId | null>,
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
    const errand = restoredErrandOf(viewRef.current, missionId, threads);
    if (errand !== null) {
      restoringErrand.current = errand;
      onOpenThread(errand);
    }
  }, [detail, missionId, onOpenThread, openCount, openThread, restoringErrand, threads, viewRef]);
}
