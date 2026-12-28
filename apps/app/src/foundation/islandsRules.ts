import { channelTextOf, contrastOf, luminanceOf, mixColors } from "./colorMix";
import type { ColorScheme } from "./colorSchemeRules";
import type { Palette } from "./palettes";

// The Islands layout: the sidebar, each conversation pane, and the quest panel float as rounded panels on a canvas. It
// belongs to no theme: the canvas, the island, the hairline, and the shadow take their colors from the theme's palette.
// The owner picks the layout, then tunes the canvas, the gap between the panels, their corner radius, and how high they
// lift.

/** The layouts the owner can choose: floating islands, or the flat frame the app had before CHG-0672. */
export const layouts = ["islands", "flat"] as const;
export type Layout = (typeof layouts)[number];

/** The canvas under the islands: a cool or a warm glow, or plain. */
export const islandCanvases = ["cool", "warm", "flat"] as const;
export type IslandCanvas = (typeof islandCanvases)[number];

/** The gaps the owner can choose, in points. */
export const islandGaps = [4, 6, 8, 10, 14, 20] as const;
/** The corner radii the owner can choose, in points. */
export const islandRadii = [6, 10, 14, 18, 22] as const;
/** The lifts the owner can choose, as a multiple of the usual shadow; none draws no shadow. */
export const islandLifts = [0, 0.5, 1, 2, 3] as const;

/** The owner's layout and the Islands settings that apply while it is Islands. */
export type Islands = {
  readonly canvas: IslandCanvas;
  readonly gap: (typeof islandGaps)[number];
  readonly layout: Layout;
  readonly lift: (typeof islandLifts)[number];
  readonly radius: (typeof islandRadii)[number];
};

/** Islands is the default layout; the rest are the prototype's settings, which the owner chose it from. */
export const defaultIslands: Islands = { canvas: "cool", gap: 10, layout: "islands", lift: 1, radius: 14 };

const oneOf = <T>(options: ReadonlyArray<T>, value: unknown, fallback: T): T =>
  options.find((option) => option === value) ?? fallback;

/** Whether a parsed value is a plain object whose fields can be read by name. */
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/**
 * The settings a stored text names; each missing or unknown one is the default. Text saved while Islands was a theme
 * (CHG-0668) has no layout and keeps its canvas, gap, radius, and lift.
 */
export function islandsOf(stored: string | null): Islands {
  let parsed: Record<string, unknown> = {};
  try {
    const value: unknown = stored === null ? null : JSON.parse(stored);
    if (isRecord(value)) parsed = value;
  } catch {
    // Unreadable text keeps the defaults.
  }
  return {
    canvas: oneOf(islandCanvases, parsed.canvas, defaultIslands.canvas),
    gap: oneOf(islandGaps, parsed.gap, defaultIslands.gap),
    layout: oneOf(layouts, parsed.layout, defaultIslands.layout),
    lift: oneOf(islandLifts, parsed.lift, defaultIslands.lift),
    radius: oneOf(islandRadii, parsed.radius, defaultIslands.radius),
  };
}

/** The palette colors a canvas and its shadow are derived from. */
export type CanvasTones = Pick<Palette, "glowCool" | "glowWarm" | "ground" | "page" | "text">;

/** The least contrast, as a ratio, that tells the canvas from an island at a glance. */
const leastStep = 1.06;

/**
 * The canvas's plain color: the theme's `ground` when it is darker than the islands (`page`) by a visible step, as in
 * most themes. A theme with no such ground (One's dark ground is lighter than its page) gets its page shaded toward
 * black, and a page that is already black gets it lightened a little instead.
 */
export function canvasColorOf(tones: Pick<CanvasTones, "ground" | "page">, scheme: ColorScheme): string {
  const { ground, page } = tones;
  if (luminanceOf(ground) < luminanceOf(page) && contrastOf(ground, page) >= leastStep) return ground;
  const shaded = mixColors(page, "#000000", scheme === "dark" ? 0.55 : 0.08);
  return contrastOf(shaded, page) >= leastStep ? shaded : mixColors(page, "#ffffff", 0.11);
}

/** How much of the theme's glow tint the canvas takes at its brightest, in each look. */
const glowShares = { dark: 0.09, light: 0.07 } as const satisfies Record<ColorScheme, number>;

/** The glow's tint at its peak share, as an 8-digit hex color: translucent, so it composes over the layers under it. */
const glowStartOf = (tint: string, scheme: ColorScheme): string =>
  `${tint}${Math.round(glowShares[scheme] * 255)
    .toString(16)
    .padStart(2, "0")}`;

/**
 * The canvas's plain color, and the CSS background image that draws it with its glow spreading from the lower right.
 * The plain color is a layer of the image, so it needs no background color of its own beside it. The glow starts at the
 * tint's peak share and fades out, so over the plain canvas it composes to the same color an opaque glow drew.
 */
export function canvasOf(
  canvas: IslandCanvas,
  tones: CanvasTones,
  scheme: ColorScheme,
): { base: string; color: string; background: string; glow: string | null } {
  const color = canvasColorOf(tones, scheme);
  const tint = canvas === "warm" ? tones.glowWarm : tones.glowCool;
  const start = canvas === "flat" ? color : glowStartOf(tint, scheme);
  const glow = canvas === "flat" ? null : `radial-gradient(60% 50% at 70% 85%, ${start}, transparent 70%)`;
  const base = `linear-gradient(${color}, ${color})`;
  return {
    background: `radial-gradient(60% 50% at 70% 85%, ${start}, transparent 70%), ${base}`,
    base,
    color,
    glow,
  };
}

/** How strong the shadow is in each look at a lift of one: the theme's ink is dark in the light look, so it is lighter. */
const shadowStrengths = { dark: 1, light: 0.6 } as const satisfies Record<ColorScheme, number>;

/** The layers of an island's shadow: their offset down, blur, spread, and strength at a lift of one in the dark look. */
const shadowLayers = [
  { alpha: 0.05, blur: 1, spread: 0, y: 1 },
  { alpha: 0.07, blur: 10, spread: -2, y: 4 },
  { alpha: 0.12, blur: 40, spread: -12, y: 18 },
] as const;

/** The color of the shadow's ink: the theme's text in the light look, and black in the dark look. */
const shadowInkOf = (scheme: ColorScheme, ink: string): string => (scheme === "dark" ? "#000000" : ink);

/**
 * The three-layer shadow under an island, scaled by its lift; none at a lift of zero. Its color is the ink of the
 * light look (the theme's text), and black in the dark look.
 */
export function islandShadowOf(lift: number, scheme: ColorScheme, ink: string): string {
  if (lift === 0) return "none";
  const channels = channelTextOf(shadowInkOf(scheme, ink));
  return shadowLayers
    .map(({ alpha, blur, spread, y }) => {
      const strength = Math.round(alpha * lift * shadowStrengths[scheme] * 1000) / 1000;
      return `0 ${y}px ${blur}px ${spread === 0 ? "" : `${spread}px `}rgb(${channels} / ${strength})`;
    })
    .join(", ");
}
