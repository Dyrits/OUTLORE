// Pure keyboard navigation and modal focus-trap rules for Quick open (CHG-0878).

/** Wraps the highlighted Quick open row index when stepping up or down with arrow keys. */
export function nextQuickOpenIndex(currentIndex: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  return (((currentIndex + delta) % count) + count) % count;
}

/** What a key in Quick open does: the search field reports keys itself, as react-native-web stops them there. */
export type QuickOpenKeyAction = "close" | "next" | "previous" | "open" | "openInSplit";

/** The action of a key pressed in Quick open, or null for a key it leaves to the field (a composing key included). */
export function quickOpenKeyActionOf(
  key: { readonly ctrlKey: boolean; readonly isComposing: boolean; readonly key: string; readonly metaKey: boolean },
  canOpenInSplit: boolean,
): QuickOpenKeyAction | null {
  if (key.isComposing) return null;
  if (key.key === "Escape") return "close";
  if (key.key === "ArrowDown") return "next";
  if (key.key === "ArrowUp") return "previous";
  if (key.key !== "Enter") return null;
  return (key.metaKey || key.ctrlKey) && canOpenInSplit ? "openInSplit" : "open";
}

/** Where Tab moves the focus to stay inside the window, from the focused control's index, or null to let it move. */
export function trappedFocusIndex(focusedIndex: number, count: number, isBackward: boolean): number | null {
  if (count === 0) return null;
  if (focusedIndex < 0) return isBackward ? count - 1 : 0;
  if (!isBackward && focusedIndex === count - 1) return 0;
  if (isBackward && focusedIndex === 0) return count - 1;
  return null;
}
