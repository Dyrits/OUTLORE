import { useEffect, useRef, useState } from "react";
import type { ChronicleTarget } from "../conversation/chronicleTarget";
import { isOnShowOf, isOverOf, type Jump, type JumpView } from "./chronicleJump";

/** Holds the window's pending jump: the target to reveal now, if any, and how to start or drop a jump. */
export function useChronicleJump(view: JumpView): {
  readonly setJump: (jump: Jump | null) => void;
  readonly target: ChronicleTarget | null;
} {
  const [jump, setJump] = useState<Jump | null>(null);
  const shown = useRef<Jump | null>(null);
  const isOnShow = jump !== null && isOnShowOf(jump, view);
  useEffect(() => {
    if (jump === null) return;
    if (isOnShow) shown.current = jump;
    else if (isOverOf(jump, view, shown.current === jump)) {
      shown.current = null;
      setJump(null);
    }
  }, [isOnShow, jump, view]);
  return { setJump, target: isOnShow ? jump.target : null };
}
