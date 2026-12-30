import { mixColors } from "./colorMix";
import type { Palette } from "./palettes";

const hoveredAlpha = "0f";
const chosenAlpha = "1a";

/**
 * The fills of a sidebar row under the pointer and chosen (CHG-1090). They are the text's own color, thinned, so they
 * show on whatever the sidebar stands on: its own surface, or the window's ground where it lies flat.
 */
export const rowTintsOf = (colors: Pick<Palette, "text">) => ({
  hovered: `${colors.text}${hoveredAlpha}`,
  selected: `${colors.text}${chosenAlpha}`,
});

/** The solid color a chosen row shows where its fill, thinned from `ink`, lies on `under`. */
export const chosenFillOn = (under: string, ink: string) =>
  mixColors(under, ink, Number.parseInt(chosenAlpha, 16) / 255);
