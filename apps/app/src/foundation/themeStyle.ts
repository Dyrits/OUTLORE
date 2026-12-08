import { Platform } from "react-native";
import type { Palette } from "./palettes";

// What a theme says about shape and type, apart from color, so that a later theme can differ in style (realm-workspaces).

/** A theme's corner radii, from small controls to the main panel, its outline width, and its typefaces. */
export type ThemeStyle = {
  readonly fonts: { readonly mono: string; readonly sans: string };
  readonly outlineWidth: number;
  readonly radii: {
    readonly lg: number;
    readonly md: number;
    readonly pill: number;
    readonly sm: number;
    readonly xl: number;
  };
};

/** The style every ready-made theme shares today, with the system typeface on every platform. */
export const sharedThemeStyle: ThemeStyle = {
  fonts: {
    mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
    sans: Platform.OS === "web" ? 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' : "System",
  },
  outlineWidth: 1,
  radii: { lg: 8, md: 6, pill: 999, sm: 4, xl: 12 },
};

/** The hairline control border drawn around boxes, cards, and buttons in the active palette. */
export const outlineOf = (colors: Palette, outlineWidth: number = sharedThemeStyle.outlineWidth) =>
  ({ borderColor: colors.edge, borderWidth: outlineWidth }) as const;

/** The rounded corner of boxes, cards, and buttons. */
export const roundOf = (radii: ThemeStyle["radii"]) => ({ borderRadius: radii.md }) as const;
