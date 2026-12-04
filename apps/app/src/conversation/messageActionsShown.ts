/**
 * Whether the device has no pointer that hovers, such as a touch screen. The media query is passed in, so the decision
 * runs in plain Node; where the window cannot answer the query, the device is taken to hover.
 */
export const cannotHoverOf = (matchesQuery: (query: string) => boolean | undefined): boolean =>
  matchesQuery("(hover: none)") === true;

/**
 * Whether a message's action icons (Reply, Copy) show: while the pointer is on the message or it has focus, and always
 * on a device that cannot hover, where nothing would otherwise bring them up.
 */
export const actionsShownOf = ({ cannotHover, isHovered }: { cannotHover: boolean; isHovered: boolean }): boolean =>
  cannotHover || isHovered;
