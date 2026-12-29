import type { Palette } from "./palettes";

/**
 * The fills of a sidebar row under the pointer and chosen (CHG-1090). They are the text's own color, thinned, so they
 * show on whatever the sidebar stands on: its own surface, or the window's ground where it lies flat.
 */
export const rowTintsOf = (colors: Pick<Palette, "text">) => ({
  hovered: `${colors.text}0f`,
  selected: `${colors.text}1a`,
});
