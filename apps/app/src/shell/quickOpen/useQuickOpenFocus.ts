import type { RefObject } from "react";
import { type ElementRef, useEffect } from "react";
import { Platform, type View } from "react-native";
import { captureQuickOpenFocus } from "./quickOpenKeys";
import type { QuickOpenKeys } from "./useQuickOpenKeys";

/**
 * Focuses the Quick open window's search field as it shows, restoring what was focused before it when it closes, and
 * keeps the row the keyboard chose in view.
 */
export function useQuickOpenFocus({
  activeRow,
  boundedIndex,
  isKeyboardMove,
  isRowFocusMove,
  isVisible,
  searchInput,
}: {
  /** The highlighted row's instance, which the keyboard's choice scrolls into view. */
  readonly activeRow: RefObject<ElementRef<typeof View> | null>;
  /** The row the highlight is on. */
  readonly boundedIndex: number;
  readonly isKeyboardMove: QuickOpenKeys["isKeyboardMove"];
  readonly isRowFocusMove: QuickOpenKeys["isRowFocusMove"];
  /** Whether the window shows. */
  readonly isVisible: boolean;
  readonly searchInput: QuickOpenKeys["searchInput"];
}) {
  // Capture the trigger before focusing the search input so closing Quick open restores prior focus.
  useEffect(() => {
    if (!isVisible) return;
    if (Platform.OS !== "web" || typeof document === "undefined") {
      searchInput.current?.focus();
      return;
    }
    return captureQuickOpenFocus(document.activeElement, searchInput.current);
  }, [isVisible, searchInput]);
  // A row chosen with the arrow keys is scrolled into view; the list keeps its place while the row is already seen.
  // Arrows pressed on a row take the focus to the new one, so Enter never opens another row than the highlighted one.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the active row moved, which the ref does not show.
  useEffect(() => {
    if (!isKeyboardMove.current) return;
    isKeyboardMove.current = false;
    const row = activeRow.current as unknown as HTMLElement | null;
    if (isRowFocusMove.current) row?.focus();
    row?.scrollIntoView?.({ block: "nearest" });
  }, [boundedIndex]);
}
