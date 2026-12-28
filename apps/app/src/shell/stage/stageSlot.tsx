import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { ShownScope } from "../shownScope";

/** The panes the stage draws. */
export type StageKind = "channel" | "panel";

/** Where a pane stands: taking the room, on the right at its width, or kept mounted out of sight. */
export type StagePlace = "away" | "main" | "side";

/** The frame of a pane, which takes the focus when the panel beside it is hidden. */
export const stageFrameIdOf = (kind: StageKind): string => `stage-${kind}`;

/** The name of a pane's frame, which a screen reader reads when the focus lands on it. */
const frameNames = { channel: "Channel", panel: "Quests and details" } as const satisfies Record<StageKind, string>;

/**
 * One pane's place on the stage, drawn as an Islands card or a Flat pane. A pane out of sight stays mounted, so it keeps
 * its scroll and draft for the way back.
 */
export function StageSlot({
  children,
  kind,
  place,
  resizer,
  surface,
  width,
}: {
  readonly children: ReactNode;
  readonly kind: StageKind;
  readonly place: StagePlace;
  /** The strip the panel is dragged by, on its left edge. */
  readonly resizer?: ReactNode;
  readonly surface: ViewStyle;
  /** The panel's width; the pane taking the room has the rest. */
  readonly width: number;
}) {
  const placed = { away: local.away, main: local.main, side: { width } } satisfies Record<StagePlace, ViewStyle>;
  return (
    <View style={placed[place]}>
      <View
        accessibilityLabel={frameNames[kind]}
        accessibilityRole="group"
        nativeID={stageFrameIdOf(kind)}
        style={[local.frame, surface]}
        tabIndex={-1}
      >
        <ShownScope isShown={place !== "away"}>{children}</ShownScope>
      </View>
      {resizer}
    </View>
  );
}

const local = StyleSheet.create({
  away: { display: "none" },
  frame: { flex: 1 },
  main: { flex: 1, minWidth: 0 },
});
