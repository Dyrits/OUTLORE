import type { MissionId } from "@outlore/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChronicleTarget } from "../conversation/chronicleTarget";
import type { windowViewOf } from "./windowView";

// A jump from the Chronicle or the Inbox to an entry of a conversation. Its target holds once the conversation shows,
// and is forgotten when the owner leaves it, so coming back later does not jump again.

/** The conversation a jump opens, and the entry to reveal in it. */
export type Jump =
  | { readonly kind: "mission"; readonly missionId: MissionId; readonly target: ChronicleTarget }
  | { readonly kind: "channel"; readonly outpostId: string | null; readonly target: ChronicleTarget };

/** The destination the window shows, as far as a jump reads it. */
export type JumpView = Pick<ReturnType<typeof windowViewOf>, "channel" | "errandsRequest" | "openMission" | "place">;

/** Whether the conversation a jump opens is the one on show. */
export const isOnShowOf = (jump: Jump, view: JumpView): boolean => {
  if (jump.kind === "mission") return view.openMission === jump.missionId && view.errandsRequest === null;
  return view.place === "Channel" && view.openMission === null && (view.channel?.id ?? null) === jump.outpostId;
};

/** Whether a jump is over: its conversation was shown and left, or the quest was opened on its errands instead. */
export const isOverOf = (jump: Jump, view: JumpView, wasShown: boolean): boolean => {
  if (isOnShowOf(jump, view)) return false;
  return wasShown || (jump.kind === "mission" && view.errandsRequest !== null);
};

/** Holds the window's pending jump: the target to reveal now, if any, and how to start or drop a jump. */
export function useChronicleJump(view: JumpView): {
  readonly setJump: (jump: Jump | null) => void;
  readonly target: ChronicleTarget | null;
} {
  const [jump, setJumpState] = useState<Jump | null>(null);
  const shown = useRef<Jump | null>(null);
  const isOnShow = jump !== null && isOnShowOf(jump, view);
  useEffect(() => {
    if (jump === null) return;
    if (isOnShow) shown.current = jump;
    else if (isOverOf(jump, view, shown.current === jump)) {
      shown.current = null;
      setJumpState(null);
    }
  }, [isOnShow, jump, view]);
  const setJump = useCallback((next: Jump | null) => setJumpState(next), []);
  return { setJump, target: isOnShow ? jump.target : null };
}
