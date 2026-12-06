/**
 * Whether the device has no pointer that hovers, such as a touch screen. The media query is passed in, so the decision
 * runs in plain Node; where the window cannot answer the query, the device is taken to hover.
 */
export const cannotHoverOf = (matchesQuery: (query: string) => boolean | undefined): boolean =>
  matchesQuery("(hover: none)") === true;

/** The minimal media query handle needed to read and watch whether the device can hover. */
export type HoverMediaQuery = {
  readonly matches: boolean;
  readonly addEventListener?: (type: "change", listener: () => void) => void;
  readonly removeEventListener?: (type: "change", listener: () => void) => void;
};

/**
 * Watches the `(hover: none)` media query and notifies on input-environment changes; returns a cleanup that removes
 * the listener. When `matchMedia` or its event methods are absent, returns a no-op cleanup.
 */
export const subscribeCannotHover = (
  matchMedia: ((query: string) => HoverMediaQuery | undefined) | undefined,
  onChange: () => void,
): (() => void) => {
  const query = matchMedia?.("(hover: none)");
  if (query?.addEventListener === undefined || query.removeEventListener === undefined) return () => {};
  query.addEventListener("change", onChange);
  return () => query.removeEventListener?.("change", onChange);
};

/**
 * Whether a message's action icons (Reply, Copy) show: while the pointer is on the message or it has focus, and always
 * on a device that cannot hover, where nothing would otherwise bring them up.
 */
export const actionsShownOf = ({ cannotHover, isHovered }: { cannotHover: boolean; isHovered: boolean }): boolean =>
  cannotHover || isHovered;
