import { View } from "react-native";
import { makeThemedStyles } from "../../foundation/theme";
import { PaneButton } from "../paneStrip";
import { noDragRegion } from "../windowRegions";
import type { ColumnKind, ColumnPlan } from "./columnPlan";
import { ColumnResizer } from "./columnResizer";

// What draws the edges between the shown columns (task 08): the strips that drag them, and the Equal widths button.

/** How far from the window's right edge the Equal widths button sits in the Islands layout: past the Workshop button. */
const topBarEndReach = 42;

/**
 * A resizer on the edge between each two neighbouring shown columns, drawn on the row above the columns; the strip
 * sits at the middle of the gap the row lays between the two, whose widths and gaps place it exactly.
 */
export function ColumnResizers({
  onDrag,
  onEnd,
  onStart,
  plan,
}: {
  readonly onDrag: (left: ColumnKind, right: ColumnKind, dx: number) => void;
  readonly onEnd: () => void;
  readonly onStart: () => void;
  readonly plan: ColumnPlan;
}) {
  let edge = 0;
  return plan.columns.flatMap((column, index) => {
    edge += column.width;
    const next = plan.columns[index + 1];
    if (next === undefined) return [];
    const center = edge + plan.gap * index + plan.gap / 2;
    return [
      <ColumnResizer
        key={`resize:${column.kind}`}
        label="Resize the columns"
        left={center}
        onDrag={(dx) => onDrag(column.kind, next.kind, dx)}
        onEnd={onEnd}
        onStart={onStart}
      />,
    ];
  });
}

/** The Equal widths button: over the top bar's empty middle in the Islands layout, on a bar of its own in Flat. */
export function EqualWidthsBar({
  gap,
  isIslands,
  onPress,
}: {
  readonly gap: number;
  readonly isIslands: boolean;
  readonly onPress: () => void;
}) {
  const local = useStyles();
  return (
    <View
      style={
        isIslands
          ? // Beside the Workshop button, so the islands all start at one height.
            [local.toolbarIslands, { right: topBarEndReach - gap }, noDragRegion]
          : [local.toolbar, local.toolbarFlat]
      }
    >
      <PaneButton glyph="↔" label="Equal widths" onPress={onPress} />
    </View>
  );
}

const useStyles = makeThemedStyles((colors) => ({
  toolbar: { alignItems: "flex-end", paddingHorizontal: 8 },
  toolbarFlat: { backgroundColor: colors.page, borderBottomWidth: 1, borderColor: colors.edge },
  toolbarIslands: { position: "absolute", top: -33, zIndex: 5 },
}));
