import { contrastOf, luminanceOf } from "./colorMix";
import { clampForegroundForContrast, clampSurfaceForContrast, endpointOf, hexToOklch } from "./oklch";
import type { Palette } from "./palettes";
import { chosenFillOn } from "./rowTints";

// What each ink is drawn on, as acceptance 12 of the Realm workspaces agreement lists it (CHG-0877, CHG-1090): text at the text floor, icons and strong borders at the graphic floor.
// The hairline `border` is decorative and keeps the theme's own value.
const readingSurfaces = [
  "page",
  "surface",
  "canvas",
  "control",
  "controlHover",
  "controlActive",
  "bubble",
  "bubbleUser",
  "sidebar",
] as const satisfies ReadonlyArray<keyof Palette>;

type InkPairs = ReadonlyArray<readonly [keyof Palette, ReadonlyArray<keyof Palette>]>;

/** Text tokens and the surfaces each is read on. */
export const textPairs: InkPairs = [
  ["text", [...readingSurfaces, "accentSoft"]],
  ["textSecondary", readingSurfaces],
  ["textMuted", [...readingSurfaces, "accentSoft"]],
  ["textDim", readingSurfaces],
  ["placeholder", ["page", "surface", "canvas", "control"]],
  ["onGround", ["ground", "sidebar"]],
  ["accentText", ["page", "surface", "canvas", "control", "sidebar", "accentSoft"]],
  ["dangerText", ["page", "surface", "dangerSoft"]],
  ["successText", ["page", "surface", "successSoft"]],
  ["warningText", ["page", "surface", "warningSoft", "marker"]],
  ["underwayText", ["page", "surface", "underwaySoft"]],
  ["violet", ["page", "surface", "violetSoft"]],
  ["yellow", ["page", "surface", "yellowSoft"]],
];

/** Icon and control-border tokens and the surfaces each is seen against. */
export const graphicPairs: InkPairs = [
  ["edge", ["page", "surface", "canvas", "control", "sidebar"]],
  ["borderStrong", ["page", "surface"]],
  ["danger", ["page", "surface"]],
  ["success", ["page", "surface"]],
  ["warning", ["page", "surface"]],
  ["underway", ["page", "surface"]],
  ["highlight", ["page", "surface", "sidebar"]],
];

const passes = (ink: string, surfaces: ReadonlyArray<string>, floor: number) =>
  surfaces.every((surface) => contrastOf(ink, surface) >= floor);

/** The ink, or the nearest ink of its hue that reaches the floor on every surface, moving away from their luminance; the direction's endpoint when no color reaches the floor. */
const readableOn = (ink: string, surfaces: ReadonlyArray<string>, floor: number): string => {
  if (passes(ink, surfaces, floor)) return ink;
  const mean = surfaces.reduce((sum, surface) => sum + luminanceOf(surface), 0) / surfaces.length;
  const away = mean > 0.18 ? "dark" : "light";
  // A floor no color reaches keeps the endpoint, the farthest color in the direction, and the pass reports the pair it could not verify.
  return clampForegroundForContrast(hexToOklch(ink), surfaces, floor, away) ?? endpointOf(away);
};

/** A pair whose floor no color reaches, not even white or black: the ink the palette keeps anyway and the surfaces it cannot read on. */
export type UnreadablePair = {
  readonly ink: keyof Palette;
  readonly surfaces: ReadonlyArray<keyof Palette>;
};

/**
 * A palette tightened to its floors with the pairs no color could verify listed beside it; the accent is moved off its label rather than the label off it.
 * The `edge` outline keeps the theme's own light value unless `isOutlineHeld` (CHG-1090): a dark line round every panel and field crowds the window, and
 * the system's Increased Contrast brings it back.
 */
export const keepReadable = (
  palette: Palette,
  textFloor: number,
  graphicFloor: number,
  isOutlineHeld = false,
): { colors: Palette; unreadable: ReadonlyArray<UnreadablePair> } => {
  const colors: Record<keyof Palette, string> = { ...palette };
  const unreadable: UnreadablePair[] = [];
  const tighten = (pairs: InkPairs, floor: number) => {
    for (const [ink, surfaces] of pairs) {
      const on = surfaces.map((surface) => colors[surface]);
      colors[ink] = readableOn(colors[ink], on, floor);
      // The recheck catches a pair whose floor no color reaches, so the pass fails it instead of claiming it.
      if (!passes(colors[ink], on, floor)) unreadable.push({ ink, surfaces });
    }
  };
  tighten(textPairs, textFloor);
  // A chosen sidebar row lays the text's own color, thinned, on the sidebar or on the window's ground (CHG-1090): its title reads there too.
  const chosenFills = (ink: string) => [colors.sidebar, colors.ground].map((under) => chosenFillOn(under, ink));
  if (!passes(colors.text, chosenFills(colors.text), textFloor)) {
    // The fill moves with the ink, so the ink is cleared against the strongest fill any ink could make.
    const strongest = endpointOf(luminanceOf(colors.sidebar) > 0.18 ? "dark" : "light");
    colors.text = readableOn(colors.text, chosenFills(strongest), textFloor);
    if (!passes(colors.text, chosenFills(colors.text), textFloor))
      unreadable.push({ ink: "text", surfaces: ["sidebar", "ground"] });
  }
  tighten(
    graphicPairs.filter(([ink]) => isOutlineHeld || ink !== "edge"),
    graphicFloor,
  );
  if (!passes(colors.onAccent, [colors.accent], textFloor)) {
    const away = luminanceOf(colors.onAccent) > 0.5 ? "dark" : "light";
    colors.accent =
      clampSurfaceForContrast(hexToOklch(colors.accent), [colors.onAccent], textFloor, away) ?? endpointOf(away);
    if (!passes(colors.onAccent, [colors.accent], textFloor))
      unreadable.push({ ink: "onAccent", surfaces: ["accent"] });
  }
  return { colors, unreadable };
};
