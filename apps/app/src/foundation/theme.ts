import type { MissionState, ThreadState } from "@outlore/contracts";
import { Platform } from "react-native";
import type { Palette } from "./palettes";

export { deriveTokens, shuffleCustomTheme, stateTonesOf } from "./deriveTokens";
export { makeThemedStyles, ThemeProvider, useTheme } from "./themeContext";

/** The hairline control border drawn around boxes, cards, and buttons in the active palette. */
export const outlineOf = (colors: Palette) => ({ borderColor: colors.edge, borderWidth: 1 }) as const;

/** Corner radii, from small controls to the main panel. */
export const radii = { lg: 8, md: 6, pill: 999, sm: 4, xl: 12 } as const;

/** The rounded corner of boxes, cards, and buttons. */
export const round = { borderRadius: radii.md } as const;

/** Type sizes; the base is a desktop app's 14 points. */
export const fontSizes = { base: 14, lg: 16, md: 13, sm: 12, title: 20, xl: 18, xs: 11 } as const;

/** The system typeface on every platform. */
export const fonts = {
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
  sans: Platform.OS === "web" ? 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' : "System",
} as const;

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
