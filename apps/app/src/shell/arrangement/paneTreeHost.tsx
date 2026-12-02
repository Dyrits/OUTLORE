import { type ReactNode, useRef } from "react";
import { PanResponder, Pressable, Text, View } from "react-native";
import { useIslandFrame } from "../../foundation/islands";
import { fontSizes, makeThemedStyles, radii } from "../../foundation/theme";
import { colResizeCursor, handCursor, rowResizeCursor } from "../../ui/pointer";
import type { PaneSlot, SplitDivider } from "./arrangementLayout";

/** Props for rendering a 2D split tree of panes with dividers and a folded-pane strip. */
export type PaneTreeHostProps = {
  readonly dividers?: ReadonlyArray<SplitDivider>;
  readonly folded: ReadonlyArray<string>;
  readonly labelOfPane?: (paneId: string) => string;
  readonly onResize?: (splitPath: ReadonlyArray<number>, dividerIndex: number, nextRatio: number) => void;
  readonly onReveal?: (paneId: string) => void;
  readonly renderPane: (paneId: string, slot: PaneSlot) => ReactNode;
  readonly slots: ReadonlyArray<PaneSlot>;
};

const dividerHitSize = 8;

type DividerBarProps = {
  readonly divider: SplitDivider;
  readonly onResize: (splitPath: ReadonlyArray<number>, dividerIndex: number, nextRatio: number) => void;
};

function DividerBar({ divider, onResize }: DividerBarProps) {
  const styles = useStyles();
  const latestRef = useRef({ divider, onResize });
  latestRef.current = { divider, onResize };
  const startWeightRef = useRef(0.5);

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const current = latestRef.current.divider;
        startWeightRef.current = current.weights[current.dividerIndex] ?? 0.5;
        // Prevent accidental text selection while dragging a split divider on the web.
        if (typeof document !== "undefined") document.body.style.userSelect = "none";
      },
      onPanResponderMove: (_event, gesture) => {
        const { divider: current, onResize: resize } = latestRef.current;
        if (current.splitSize <= 0) return;
        const delta = current.axis === "horizontal" ? gesture.dx : gesture.dy;
        const nextRatio = startWeightRef.current + delta / current.splitSize;
        resize(current.path, current.dividerIndex, nextRatio);
      },
      onPanResponderRelease: () => {
        if (typeof document !== "undefined") document.body.style.userSelect = "";
      },
      onPanResponderTerminate: () => {
        if (typeof document !== "undefined") document.body.style.userSelect = "";
      },
      onStartShouldSetPanResponder: () => true,
    }),
  ).current;

  const isHorizontal = divider.axis === "horizontal";
  const positionStyle = isHorizontal
    ? { height: divider.height, left: divider.x - dividerHitSize / 2, top: divider.y, width: dividerHitSize }
    : { height: dividerHitSize, left: divider.x, top: divider.y - dividerHitSize / 2, width: divider.width };

  return (
    <View
      accessibilityLabel={isHorizontal ? "Resize pane columns" : "Resize pane rows"}
      {...responder.panHandlers}
      style={[styles.divider, positionStyle, isHorizontal ? colResizeCursor : rowResizeCursor]}
    />
  );
}

/** Draws computed pane slots as Islands cards or Flat panes with interactive split dividers and folded pills. */
export function PaneTreeHost({
  dividers = [],
  folded,
  labelOfPane,
  onResize,
  onReveal,
  renderPane,
  slots,
}: PaneTreeHostProps) {
  const islandFrame = useIslandFrame();
  const styles = useStyles();
  const inset = islandFrame !== null ? islandFrame.gap / 2 : 0;

  return (
    <View style={[styles.root, islandFrame !== null ? { backgroundColor: islandFrame.canvas } : styles.flatCanvas]}>
      <View style={styles.stage}>
        {slots.map((slot) => {
          const width = Math.max(0, slot.width - inset * 2);
          const height = Math.max(0, slot.height - inset * 2);
          return (
            <View
              key={slot.paneId}
              style={[
                styles.slot,
                islandFrame !== null ? islandFrame.island : styles.flatSlot,
                { height, left: slot.x + inset, top: slot.y + inset, width },
              ]}
            >
              {renderPane(slot.paneId, slot)}
            </View>
          );
        })}

        {onResize !== undefined
          ? dividers.map((divider) => {
              const key = `${divider.axis}:${divider.path.join(".")}:${divider.dividerIndex}`;
              return <DividerBar divider={divider} key={key} onResize={onResize} />;
            })
          : null}
      </View>

      {folded.length > 0 ? (
        <View style={styles.foldedStrip}>
          {folded.map((paneId) => (
            <Pressable
              accessibilityLabel={`Reveal ${labelOfPane ? labelOfPane(paneId) : paneId}`}
              accessibilityRole="button"
              key={paneId}
              onPress={() => onReveal?.(paneId)}
              style={[styles.foldedPill, handCursor]}
            >
              <Text numberOfLines={1} style={styles.foldedLabel}>
                {labelOfPane ? labelOfPane(paneId) : paneId}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeThemedStyles((colors) => ({
  divider: {
    position: "absolute",
    zIndex: 4,
  },
  flatCanvas: {
    backgroundColor: colors.page,
  },
  flatSlot: {
    backgroundColor: colors.page,
    borderColor: colors.edge,
    borderWidth: 1,
    overflow: "hidden",
  },
  foldedLabel: {
    color: colors.text,
    fontSize: fontSizes.xs,
    fontWeight: "500",
    maxWidth: 160,
  },
  foldedPill: {
    backgroundColor: colors.control,
    borderColor: colors.edge,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  foldedStrip: {
    backgroundColor: colors.ground,
    borderColor: colors.edge,
    borderTopWidth: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  root: {
    flex: 1,
    overflow: "hidden",
  },
  slot: {
    position: "absolute",
  },
  stage: {
    flex: 1,
    position: "relative",
  },
}));
