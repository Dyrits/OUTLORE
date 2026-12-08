// The page behind the app in the Islands layout, as one CSS background image.

/**
 * Composes the page background layers from top to bottom: the translucent Islands glow over the opaque canvas, in a
 * window wide enough for the sidebar; empty elsewhere, where the page shows the theme's ground.
 */
export const pageBackdropOf = (options: {
  readonly hasRail: boolean;
  readonly islandBase: string | null;
  readonly islandGlow: string | null;
}): string => {
  const layers = options.hasRail ? [options.islandGlow, options.islandBase] : [];
  return layers.filter((layer): layer is string => layer !== null).join(", ");
};
