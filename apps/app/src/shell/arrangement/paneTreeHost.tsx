import { type ReactNode, useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { type LayoutChangeEvent, View } from "react-native";
import { useIslandFrame } from "../../foundation/islands";
import { makeThemedStyles } from "../../foundation/theme";
import { notchWidth } from "../paneNotches";
import { type NotchPart, PaneNotches } from "../paneStrip";
import type { LayoutBounds, PaneSlot, SplitDivider } from "./arrangementLayout";
import type { FoldedNotches } from "./arrangementNotches";
import { DividerBar } from "./paneDividerBar";

/** Visual details for one folded pane's edge notch. */
export type PaneNotchDetails = Pick<NotchPart, "kind" | "state" | "title">;

/** Props for rendering a 2D split tree of panes with dividers and per-row edge notches. */
export type PaneTreeHostProps = {
  /** The controls that sit on the right edge of a pane, after its folded neighbors. */
  readonly controlsOfPane?: (paneId: string) => ReadonlyArray<NotchPart>;
  readonly dividers?: ReadonlyArray<SplitDivider>;
  readonly folded: ReadonlyArray<string>;
  readonly labelOfPane?: (paneId: string) => string;
  readonly notchOfPane?: (paneId: string) => PaneNotchDetails;
  readonly notches?: ReadonlyArray<FoldedNotches>;
  readonly onBoundsChange?: (bounds: LayoutBounds) => void;
  readonly onResize?: (divider: SplitDivider, firstFraction: number) => void;
  readonly onResizeEnd?: () => void;
  readonly onReveal?: (paneId: string) => void;
  /** Every open pane in tree order, so folding one never moves another's view. */
  readonly paneOrder?: ReadonlyArray<string>;
  readonly renderPane: (paneId: string, slot: PaneSlot) => ReactNode;
  readonly slots: ReadonlyArray<PaneSlot>;
};

const notchPartOf = (
  paneId: string,
  notchOfPane: ((paneId: string) => PaneNotchDetails) | undefined,
  labelOfPane: ((paneId: string) => string) | undefined,
  onReveal: ((paneId: string) => void) | undefined,
): NotchPart => {
  const details = notchOfPane?.(paneId);
  return {
    id: paneId,
    kind: details?.kind ?? "errand",
    onReveal: () => onReveal?.(paneId),
    state: details?.state ?? null,
    title: details?.title ?? (labelOfPane ? labelOfPane(paneId) : paneId),
  };
};

/** A slot to draw: shown at its place, or kept out of sight for a pane that was shown and is folded now. */
type DrawnPane = { readonly isHidden: boolean; readonly slot: PaneSlot };

const drawnPanesOf = (
  slots: ReadonlyArray<PaneSlot>,
  folded: ReadonlyArray<string>,
  shownBefore: ReadonlySet<string>,
  paneOrder: ReadonlyArray<string> | undefined,
): ReadonlyArray<DrawnPane> => {
  const drawn: ReadonlyArray<DrawnPane> = [
    ...slots.map((slot) => ({ isHidden: false, slot })),
    ...folded
      .filter((paneId) => shownBefore.has(paneId))
      .map((paneId) => ({ isHidden: true, slot: { height: 0, paneId, width: 0, x: 0, y: 0 } })),
  ];
  if (paneOrder === undefined) return drawn;
  return [...drawn].sort(
    (current, next) => paneOrder.indexOf(current.slot.paneId) - paneOrder.indexOf(next.slot.paneId),
  );
};

/** Draws computed pane slots as Islands cards or Flat panes with interactive split dividers and per-row edge notches. */
export function PaneTreeHost({
  controlsOfPane,
  dividers = [],
  folded,
  labelOfPane,
  notchOfPane,
  notches,
  onBoundsChange,
  onResize,
  onResizeEnd,
  onReveal,
  paneOrder,
  renderPane,
  slots,
}: PaneTreeHostProps) {
  const islandFrame = useIslandFrame();
  const styles = useStyles();
  const inset = islandFrame !== null ? islandFrame.gap / 2 : 0;
  const lastBoundsRef = useRef<LayoutBounds | null>(null);
  // A pane that folds keeps its view, so its tab, scroll and queries are there when it is pressed back open.
  const shownBeforeRef = useRef<Set<string>>(new Set());
  useLayoutEffect(() => {
    for (const slot of slots) shownBeforeRef.current.add(slot.paneId);
  }, [slots]);

  const handleStageLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (onBoundsChange === undefined) return;
      const width = Math.floor(event.nativeEvent.layout.width);
      const height = Math.floor(event.nativeEvent.layout.height);
      if (width <= 0 || height <= 0) return;
      const previous = lastBoundsRef.current;
      if (previous !== null && previous.width === width && previous.height === height) return;
      const next = { height, width };
      lastBoundsRef.current = next;
      onBoundsChange(next);
    },
    [onBoundsChange],
  );

  const notchesBySlot = useMemo(() => {
    const resolved: ReadonlyArray<FoldedNotches> =
      notches !== undefined
        ? notches
        : folded.length > 0 && slots.length > 0
          ? [{ anchorPaneId: slots[slots.length - 1]?.paneId ?? "", paneIds: folded, side: "right" }]
          : [];
    const grouped = new Map<string, { left: NotchPart[]; right: NotchPart[] }>();
    for (const group of resolved) {
      const entry = grouped.get(group.anchorPaneId) ?? { left: [], right: [] };
      const target = group.side === "left" ? entry.left : entry.right;
      for (const paneId of group.paneIds) {
        target.push(notchPartOf(paneId, notchOfPane, labelOfPane, onReveal));
      }
      grouped.set(group.anchorPaneId, entry);
    }
    return grouped;
  }, [folded, labelOfPane, notchOfPane, notches, onReveal, slots]);

  return (
    <View style={[styles.root, islandFrame === null && styles.flatCanvas]}>
      <View onLayout={handleStageLayout} style={styles.stage}>
        {drawnPanesOf(slots, folded, shownBeforeRef.current, paneOrder).map(({ isHidden, slot }) => {
          const width = Math.max(0, slot.width - inset * 2);
          const height = Math.max(0, slot.height - inset * 2);
          const slotNotches = notchesBySlot.get(slot.paneId);
          const leftParts = slotNotches?.left ?? [];
          const rightParts = isHidden ? [] : [...(slotNotches?.right ?? []), ...(controlsOfPane?.(slot.paneId) ?? [])];
          const notchPadding = {
            paddingLeft: leftParts.length > 0 ? notchWidth : 0,
            paddingRight: rightParts.length > 0 ? notchWidth : 0,
          };
          return (
            <View
              key={slot.paneId}
              style={[
                styles.slot,
                { height, left: slot.x + inset, top: slot.y + inset, width },
                isHidden && styles.hidden,
              ]}
            >
              <View
                style={[styles.paneCard, islandFrame !== null ? islandFrame.island : styles.flatSlot, notchPadding]}
              >
                {renderPane(slot.paneId, slot)}
              </View>
              {leftParts.length > 0 ? <PaneNotches parts={leftParts} side="left" /> : null}
              {rightParts.length > 0 ? <PaneNotches parts={rightParts} side="right" /> : null}
            </View>
          );
        })}

        {onResize !== undefined
          ? dividers.map((divider) => {
              const key = `${divider.axis}:${divider.path.join(".")}:${divider.dividerIndex}-${divider.secondIndex}`;
              return <DividerBar divider={divider} key={key} onResize={onResize} onResizeEnd={onResizeEnd} />;
            })
          : null}
      </View>
    </View>
  );
}

const useStyles = makeThemedStyles((colors) => ({
  flatCanvas: {
    backgroundColor: colors.page,
  },
  flatSlot: {
    backgroundColor: colors.page,
    borderColor: colors.edge,
    borderWidth: 1,
    overflow: "hidden",
  },
  hidden: {
    display: "none",
  },
  paneCard: {
    flex: 1,
    overflow: "hidden",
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
