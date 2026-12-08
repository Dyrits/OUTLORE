// Pure keyboard navigation, Enter scoping, and modal focus rules for Quick open (CHG-0878, CHG-0885).

/** Clamps a stored Quick open row index into the current entry list bounds. */
export function clampQuickOpenIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(Math.max(index, 0), count - 1);
}

/** Wraps the highlighted Quick open row index when stepping up or down with arrow keys. */
export function nextQuickOpenIndex(currentIndex: number, delta: number, count: number): number {
  if (count <= 0) return 0;
  const clamped = clampQuickOpenIndex(currentIndex, count);
  return (((clamped + delta) % count) + count) % count;
}

/** What a key in Quick open does: the search field reports keys itself, as react-native-web stops them there. */
export type QuickOpenKeyAction = "close" | "next" | "previous" | "open";

/** Checks whether a keyboard event targeted the Quick open search input rather than another control. */
export const isQuickOpenSearchTarget = (target: unknown, searchInput: unknown): boolean =>
  searchInput !== null && searchInput !== undefined && target === searchInput;

/** A control that can say whether another lies inside it. */
type Container = { readonly contains: (node: unknown) => boolean };

const isContainer = (value: unknown): value is Container =>
  typeof value === "object" && value !== null && "contains" in value && typeof value.contains === "function";

/** Checks whether a keyboard event targeted a control inside the result list, so arrow keys must take the focus along. */
export const isQuickOpenRowTarget = (target: unknown, list: unknown): boolean =>
  target !== list && isContainer(list) && list.contains(target);

/** The row the highlight takes as one is hovered: the hovered one, unless a result row holds the keyboard focus, whose row Enter opens and the highlight therefore stays on. */
export const indexOnHoverOf = ({
  current,
  focused,
  hovered,
  list,
}: {
  readonly current: number;
  /** The control that holds the focus, or null where there is no page to ask. */
  readonly focused: unknown;
  readonly hovered: number;
  readonly list: unknown;
}): number => (isQuickOpenRowTarget(focused, list) ? current : hovered);

/** The action of a key pressed in Quick open, or null when left to the focused control (including Enter on buttons). */
export function quickOpenKeyActionOf(
  key: {
    readonly ctrlKey: boolean;
    readonly isComposing: boolean;
    readonly key: string;
    readonly keyCode?: number;
    readonly metaKey: boolean;
  },
  isFromSearchInput = true,
): QuickOpenKeyAction | null {
  // Some browsers report an input method's confirming key as not composing, with key code 229 as the only sign.
  if (key.isComposing || key.keyCode === 229) return null;
  if (key.key === "Escape") return "close";
  if (key.key === "ArrowDown") return "next";
  if (key.key === "ArrowUp") return "previous";
  if (key.key !== "Enter" || !isFromSearchInput) return null;
  // Command or Control with Enter behaves as Enter (realm-workspaces, task 11).
  return "open";
}

/** The controls Tab reaches inside a window that keeps the focus. */
export const focusableSelector = 'a[href], button, input, textarea, select, [tabindex]:not([tabindex="-1"])';

/** Where Tab moves the focus to stay inside the window, from the focused control's index, or null to let it move. */
export function trappedFocusIndex(focusedIndex: number, count: number, isBackward: boolean): number | null {
  if (count === 0) return null;
  if (focusedIndex < 0) return isBackward ? count - 1 : 0;
  if (!isBackward && focusedIndex === count - 1) return 0;
  if (isBackward && focusedIndex === 0) return count - 1;
  return null;
}

/** Minimal focusable surface used when capturing and restoring Quick open focus. */
export type FocusTarget = { readonly focus?: () => void };

const isFocusTarget = (value: unknown): value is FocusTarget =>
  typeof value === "object" && value !== null && "focus" in value && typeof value.focus === "function";

/** Captures the previously focused control, focuses the search input, and returns a cleanup that restores prior focus. */
export function captureQuickOpenFocus(previous: unknown, searchInput: FocusTarget | null): () => void {
  const prior = isFocusTarget(previous) ? previous : null;
  searchInput?.focus?.();
  return () => {
    if (prior !== null && prior !== searchInput) prior.focus?.();
  };
}
