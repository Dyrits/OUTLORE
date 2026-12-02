import type { SplitAxis } from "./arrangement";
import type { SplitDivider } from "./arrangementLayout";

/** Hit strip size for a split divider on a pointer device. */
export const pointerDividerHitSize = 8;

/** Hit strip size for a split divider on a touch device. */
export const touchDividerHitSize = 24;

/** Fraction of the resized pair moved by one arrow-key press or assistive adjustment. */
export const dividerKeyStep = 0.05;

/** Larger fraction moved when Shift is held with an arrow key. */
export const dividerShiftKeyStep = 0.15;

/** ARIA orientation of the divider line itself: vertical between side-by-side columns, horizontal between stacked rows. */
export const dividerOrientationOf = (axis: SplitAxis): "horizontal" | "vertical" =>
  axis === "horizontal" ? "vertical" : "horizontal";

/** Hit area thickness in pixels for a split divider on touch or pointer input. */
export const dividerHitSizeOf = (isTouch: boolean): number => (isTouch ? touchDividerHitSize : pointerDividerHitSize);

/** Current percentage share (0 to 100) of the first pane inside its resized pair, for assistive technology. */
export const dividerValuePercentOf = (divider: SplitDivider): number => {
  if (divider.pairFraction <= 0) return 50;
  const ratio = divider.firstFraction / divider.pairFraction;
  return Math.round(Math.min(1, Math.max(0, ratio)) * 100);
};

/** Next `firstFraction` after one keyboard resize key on a divider, or null when the key does not resize this axis. */
export const dividerFractionAfterKeyOf = (divider: SplitDivider, key: string, isShiftHeld: boolean): number | null => {
  const step = (isShiftHeld ? dividerShiftKeyStep : dividerKeyStep) * divider.pairFraction;
  const deltas: Readonly<Record<string, number>> =
    divider.axis === "horizontal"
      ? { ArrowLeft: -step, ArrowRight: step, End: divider.pairFraction, Home: -divider.pairFraction }
      : { ArrowDown: step, ArrowUp: -step, End: divider.pairFraction, Home: -divider.pairFraction };
  if (!Object.hasOwn(deltas, key)) return null;
  const delta = deltas[key];
  if (delta === undefined) return null;
  return Math.min(divider.pairFraction, Math.max(0, divider.firstFraction + delta));
};

/** Next `firstFraction` after a native adjustable accessibility action, or null for unknown actions. */
export const dividerFractionAfterActionOf = (divider: SplitDivider, actionName: string): number | null => {
  const step = dividerKeyStep * divider.pairFraction;
  if (actionName === "increment") return Math.min(divider.pairFraction, divider.firstFraction + step);
  if (actionName === "decrement") return Math.max(0, divider.firstFraction - step);
  return null;
};
