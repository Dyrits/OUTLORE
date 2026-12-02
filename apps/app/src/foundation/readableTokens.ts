import { contrastOf, luminanceOf } from "./colorMix";
import { clampForegroundForContrast, clampSurfaceForContrast, hexToOklch } from "./oklch";
import type { Palette } from "./palettes";

// What each ink is drawn on, as acceptance 12 of the Realm workspaces agreement lists it (CHG-0877): text at the text floor, icons and control borders at the graphic floor.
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

/** The ink, or the nearest ink of its hue that reaches the floor on every surface, moving away from their luminance. */
const readableOn = (ink: string, surfaces: ReadonlyArray<string>, floor: number): string => {
  if (passes(ink, surfaces, floor)) return ink;
  const mean = surfaces.reduce((sum, surface) => sum + luminanceOf(surface), 0) / surfaces.length;
  return clampForegroundForContrast(hexToOklch(ink), surfaces, floor, mean > 0.18 ? "dark" : "light");
};

/** A palette whose every listed pair reaches its floor; the accent is moved off its label rather than the label off it. */
export const keepReadable = (palette: Palette, textFloor: number, graphicFloor: number): Palette => {
  const colors: Record<keyof Palette, string> = { ...palette };
  const tighten = (pairs: InkPairs, floor: number) => {
    for (const [ink, surfaces] of pairs)
      colors[ink] = readableOn(
        colors[ink],
        surfaces.map((surface) => colors[surface]),
        floor,
      );
  };
  tighten(textPairs, textFloor);
  tighten(graphicPairs, graphicFloor);
  if (!passes(colors.onAccent, [colors.accent], textFloor))
    colors.accent = clampSurfaceForContrast(
      hexToOklch(colors.accent),
      [colors.onAccent],
      textFloor,
      luminanceOf(colors.onAccent) > 0.5 ? "dark" : "light",
    );
  return colors;
};
