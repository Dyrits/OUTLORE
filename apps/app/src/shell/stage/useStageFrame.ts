import { useMemo } from "react";
import { useWindowDimensions } from "react-native";
import { useFrameRoles } from "../../foundation/frameRoles";
import { useSidebarPreference } from "../../foundation/sidebarPreference";
import { useRailState } from "../railStore";
import { sidebarInputOf } from "./sidebarStance";
import { type StageFrame, stageFrameOf, stageRoomOf } from "./stageRules";

/**
 * The gap between the stage's panels and the room they share in this window. The docked rail's hidden state and width
 * come from the rail's store, which the window's frame writes, so hiding the rail or dragging its edge sizes them again.
 */
export function useStageFrame(): { readonly frame: StageFrame; readonly room: number } {
  const { gap: islandGap } = useFrameRoles();
  const { width: windowWidth } = useWindowDimensions();
  const { isPinned, mode } = useSidebarPreference();
  const rail = useRailState();
  return useMemo(() => {
    const frame = stageFrameOf({
      ...sidebarInputOf({ isPinned, mode, rail, windowWidth }),
      islandGap,
      windowWidth,
    });
    return { frame, room: stageRoomOf(frame, windowWidth, islandGap) };
  }, [islandGap, isPinned, mode, rail, windowWidth]);
}
