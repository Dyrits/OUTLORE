import type { MissionState, ThreadState } from "@outlore/contracts";
import { roundOf, sharedThemeStyle } from "./themeStyle";

export { deriveTokens, stateTonesOf } from "./deriveTokens";
export { makeThemedStyles, ThemeProvider, useTheme } from "./themeContext";
export { outlineOf, roundOf } from "./themeStyle";

/** Corner radii, from small controls to the main panel. */
export const radii = sharedThemeStyle.radii;

/** The rounded corner of boxes, cards, and buttons. */
export const round = roundOf(sharedThemeStyle.radii);

/** Type sizes; the base is a desktop app's 14 points. */
export const fontSizes = { base: 14, lg: 16, md: 13, sm: 12, title: 20, xl: 18, xs: 11 } as const;

/** The system typeface on every platform. */
export const fonts = sharedThemeStyle.fonts;

/** A status is displayed as it is stored (mission-tracking, Mission state; CHG-0599). */
export const stateLabels = {
  Archived: "Archived",
  Attention: "Attention",
  Failed: "Failed",
  Fresh: "Fresh",
  Fulfilled: "Fulfilled",
  Resting: "Resting",
  Stopped: "Stopped",
  Underway: "Underway",
  Waiting: "Waiting",
} as const satisfies Record<ThreadState | MissionState, string>;
