import { useCallback, useEffect, useRef } from "react";
import { PanResponder, Platform, View } from "react-native";
import { makeThemedStyles } from "../../foundation/theme";
import { colResizeCursor, rowResizeCursor } from "../../ui/pointer";
import type { SplitDivider } from "./arrangementLayout";
import {
  dividerFractionAfterActionOf,
  dividerFractionAfterKeyOf,
  dividerHitSizeOf,
  dividerOrientationOf,
  dividerValuePercentOf,
} from "./paneDividerRules";

const isTouchInput = (): boolean =>
  Platform.OS !== "web" ||
  (typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches);

/** Props for one interactive split divider bar. */
export type DividerBarProps = {
  readonly divider: SplitDivider;
  readonly onResize: (divider: SplitDivider, firstFraction: number) => void;
  readonly onResizeEnd?: () => void;
};

/** Interactive split separator with pointer drag, touch hit area, arrow-key resize, and assistive actions. */
export function DividerBar({ divider, onResize, onResizeEnd }: DividerBarProps) {
  const styles = useStyles();
  const latestRef = useRef({ divider, onResize, onResizeEnd });
  latestRef.current = { divider, onResize, onResizeEnd };
  // The drag starts from the divider as shown and from the layout it was shown in, which minimum widths can move.
  const startRef = useRef(divider);
  const isDraggingRef = useRef(false);
  const previousUserSelectRef = useRef<string | null>(null);

  const endDrag = useCallback((shouldCommit: boolean) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (typeof document !== "undefined" && previousUserSelectRef.current !== null) {
      document.body.style.userSelect = previousUserSelectRef.current;
      previousUserSelectRef.current = null;
    }
    if (shouldCommit) latestRef.current.onResizeEnd?.();
  }, []);

  // Restore document text selection if the divider unmounts while a pointer drag is still active.
  useEffect(() => () => endDrag(false), [endDrag]);

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const current = latestRef.current.divider;
        startRef.current = current;
        isDraggingRef.current = true;
        // Prevent accidental text selection while dragging a split divider on the web.
        if (typeof document !== "undefined") {
          previousUserSelectRef.current = document.body.style.userSelect;
          document.body.style.userSelect = "none";
        }
      },
      onPanResponderMove: (_event, gesture) => {
        const start = startRef.current;
        if (start.splitSize <= 0) return;
        const delta = start.axis === "horizontal" ? gesture.dx : gesture.dy;
        latestRef.current.onResize(start, start.firstFraction + delta / start.splitSize);
      },
      onPanResponderRelease: () => endDrag(true),
      onPanResponderTerminate: () => endDrag(true),
      onStartShouldSetPanResponder: () => true,
    }),
  ).current;

  const isHorizontal = divider.axis === "horizontal";
  const hitSize = dividerHitSizeOf(isTouchInput());
  const orientation = dividerOrientationOf(divider.axis);
  const valuePercent = dividerValuePercentOf(divider);
  const orientationProp: object = Platform.OS === "web" ? { "aria-orientation": orientation } : {};
  const positionStyle = isHorizontal
    ? { height: divider.height, left: divider.x - hitSize / 2, top: divider.y, width: hitSize }
    : { height: hitSize, left: divider.x, top: divider.y - hitSize / 2, width: divider.width };

  return (
    <View
      accessibilityActions={[
        { label: isHorizontal ? "Widen first column" : "Heighten first row", name: "increment" },
        { label: isHorizontal ? "Narrow first column" : "Shorten first row", name: "decrement" },
      ]}
      accessibilityLabel={isHorizontal ? "Resize pane columns" : "Resize pane rows"}
      accessibilityValue={{ max: 100, min: 0, now: valuePercent }}
      accessible
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={valuePercent}
      {...orientationProp}
      onAccessibilityAction={(event) => {
        const next = dividerFractionAfterActionOf(latestRef.current.divider, event.nativeEvent.actionName);
        if (next === null) return;
        latestRef.current.onResize(latestRef.current.divider, next);
        latestRef.current.onResizeEnd?.();
      }}
      onKeyDown={(event) => {
        const next = dividerFractionAfterKeyOf(
          latestRef.current.divider,
          event.nativeEvent.key,
          event.nativeEvent.shiftKey,
        );
        if (next === null) return;
        event.preventDefault();
        latestRef.current.onResize(latestRef.current.divider, next);
      }}
      role="separator"
      tabIndex={0}
      {...responder.panHandlers}
      style={[styles.divider, positionStyle, isHorizontal ? colResizeCursor : rowResizeCursor]}
    />
  );
}

const useStyles = makeThemedStyles(() => ({
  divider: {
    position: "absolute",
    zIndex: 4,
  },
}));
