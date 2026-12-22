import type { ReactNode } from "react";
import { Platform, View } from "react-native";
import type { FrameRoles } from "../../foundation/frameRoles";
import { makeThemedStyles } from "../../foundation/theme";
import { webStyleOf } from "../../foundation/webStyle";
import { PaneNotches } from "../paneStrip";
import { ShownScope } from "../shownScope";
import { columnFrameIdOf } from "./columnFocus";
import type { ColumnNotches } from "./columnNotches";
import type { ColumnKind, PlannedColumn } from "./columnPlan";

/** What one column's slot in the row is given: its planned place, the notches on its edges, and what it holds. */
export type ColumnSlotProps = {
  /** The column's content, framed and kept clear of the notches the slot draws over it. */
  readonly children: ReactNode;
  /** The row's gap, which a notch straddling the line to the column before reaches across. */
  readonly gap: number;
  /** The roles of the frame the column draws as. */
  readonly frame: FrameRoles;
  /** Whether the column is the last one shown, which stretches to the room the row leaves. */
  readonly isLastShown: boolean;
  /** The column in the slot, which names its frame. */
  readonly kind: ColumnKind;
  /** The notches on the column's edges, with the room its content leaves for them. */
  readonly notches: ColumnNotches;
  /** The column's planned width, or undefined while it is away. */
  readonly planned: PlannedColumn | undefined;
};

// The web makes every view a stacking context, which keeps a notch's order inside its slot and under the resizer strip
// that crosses a straddling one. Without a context of its own, the slot lets that notch stand above the strip while the
// column stays beneath it, so the strip drags along the rest of the edge, even with no gap.
const unstacked = Platform.OS === "web" ? webStyleOf({ zIndex: "auto" }) : null;

/** The name of a column's frame, which a screen reader reads when the focus lands on it. */
const frameNames = {
  channel: "Channel",
  errand: "Errand panel",
  quest: "Quest panel",
} as const satisfies Record<ColumnKind, string>;

/**
 * One column's place in the row (realm-workspaces, task 62): the column drawn as an Islands card or a Flat pane at its
 * planned width, or kept mounted out of sight while it is away, with the notches of the plan standing on its edges.
 * The Tab order follows the drawing (task 63): the left notches, the content, the right notches.
 */
export function ColumnSlot({ children, frame, gap, isLastShown, kind, notches, planned }: ColumnSlotProps) {
  const local = useLocalStyles();
  return (
    <View
      style={[
        local.slot,
        notches.isStraddling && unstacked,
        planned === undefined ? local.away : { flexGrow: isLastShown ? 1 : 0, flexShrink: 1, width: planned.width },
      ]}
    >
      {notches.left.length > 0 && (
        <PaneNotches gap={gap} isStraddling={notches.isStraddling} parts={notches.left} side="left" />
      )}
      {/* The frame carries the notch padding, so the notches, its siblings, reach over it without being clipped. It
          takes the focus by request when the column is brought back and its content has no control to take it yet. */}
      <View
        accessibilityLabel={frameNames[kind]}
        accessibilityRole="group"
        nativeID={columnFrameIdOf(kind)}
        style={[
          local.frame,
          frame.columnSurface,
          { paddingLeft: notches.paddingLeft, paddingRight: notches.paddingRight },
        ]}
        tabIndex={-1}
      >
        <ShownScope isShown={planned !== undefined}>{children}</ShownScope>
      </View>
      {/* The right notches stand flush on the column's own edge: the row's gap sits outside the slot, so they take none. */}
      {notches.right.length > 0 && <PaneNotches parts={notches.right} side="right" />}
    </View>
  );
}

const useLocalStyles = makeThemedStyles(() => ({
  away: { display: "none" },
  frame: { flex: 1 },
  slot: { flexDirection: "row" },
}));
