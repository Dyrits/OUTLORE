import type { DerivedTheme } from "./deriveTokens";

// The Custom theme's backdrop as one CSS background image: a grain over the gradient, or either alone.
// The grain is black on a dark theme and white on a light one, so it only moves the backdrop away from the text on it.

const grainOf = (opacity: number, ink: string): string => {
  const svg = [
    "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'>",
    "<filter id='grain'>",
    "<feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch' result='noise'/>",
    "<feColorMatrix in='noise' values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0' result='mask'/>",
    `<feFlood flood-color='${ink}'/>`,
    "<feComposite in2='mask' operator='in'/>",
    "</filter>",
    `<rect width='100%' height='100%' filter='url(#grain)' opacity='${opacity.toFixed(2)}'/>`,
    "</svg>",
  ].join("");
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

/** The backdrop image a theme paints behind the window, or null when it paints only its ground color. */
export const backdropImageOf = (theme: DerivedTheme): string | null => {
  const grain =
    theme.textureOpacity > 0 ? grainOf(theme.textureOpacity, theme.scheme === "dark" ? "#000" : "#fff") : null;
  const layers = [grain, theme.gradientCss].filter((layer): layer is string => layer !== null);
  return layers.length === 0 ? null : layers.join(", ");
};

/**
 * Composes the page background layers from top to bottom: translucent Islands glow above any Custom backdrop, with the
 * opaque Islands canvas fallback beneath it so Cool/Warm glow stays visible over Custom gradients.
 */
export const pageBackdropOf = (options: {
  readonly backdrop: string | null;
  readonly hasRail: boolean;
  readonly islandBase: string | null;
  readonly islandGlow: string | null;
}): string => {
  const layers = [
    options.hasRail ? options.islandGlow : null,
    options.backdrop,
    options.hasRail ? options.islandBase : null,
  ].filter((layer): layer is string => layer !== null);
  return layers.join(", ");
};
