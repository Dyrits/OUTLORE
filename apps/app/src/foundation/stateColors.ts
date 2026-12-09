import { monoPalettes } from "./monoPalettes";
import type { Palette } from "./palettes";

const stateColorsOf = (palette: Palette) => ({
  danger: palette.danger,
  dangerSoft: palette.dangerSoft,
  dangerText: palette.dangerText,
  marker: palette.marker,
  success: palette.success,
  successSoft: palette.successSoft,
  successText: palette.successText,
  underway: palette.underway,
  underwaySoft: palette.underwaySoft,
  underwayText: palette.underwayText,
  violet: palette.violet,
  violetSoft: palette.violetSoft,
  warning: palette.warning,
  warningSoft: palette.warningSoft,
  warningText: palette.warningText,
  yellow: palette.yellow,
  yellowSoft: palette.yellowSoft,
});

/**
 * The colors that carry a state, which a theme with no state colors of its own takes unchanged, since state colors never
 * take a theme's tint: the set Black & white draws (One's, with a blue for Underway).
 */
export const stateColors = {
  dark: stateColorsOf(monoPalettes.dark),
  light: stateColorsOf(monoPalettes.light),
} as const;
