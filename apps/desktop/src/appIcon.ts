import type { Theme } from "../../app/src/foundation/themeName.ts";

/** The icon file of each theme, in the desktop app's `assets`. */
export const iconFiles = {
  catppuccin: "icon.png",
  "deep-night": "icon.png",
  flexoki: "icon.png",
  iskios: "icon.png",
  mono: "icon.png",
  neutral: "icon.png",
  one: "icon.png",
  outlore: "icon.png",
  parchment: "icon.png",
  "rose-pine": "icon.png",
  tide: "icon.png",
  "tokyo-night": "icon.png",
} as const satisfies Record<Theme, string>;

const isTheme = (name: unknown): name is Theme => typeof name === "string" && Object.hasOwn(iconFiles, name);

/** The icon file of a theme, as named by the window; anything that is not a theme's name is the default theme's. */
export const iconFileOf = (theme: unknown): string => iconFiles[isTheme(theme) ? theme : "neutral"];
