import { catppuccinPalettes } from "./catppuccinPalettes";
import type { ColorScheme } from "./colorSchemeRules";
import { deepNightPalettes } from "./deepNightPalettes";
import { flexokiPalettes } from "./flexokiPalettes";
import { monoPalettes } from "./monoPalettes";
import { neutralPalettes } from "./neutralPalettes";
import { onePalettes } from "./onePalettes";
import { outlorePalettes } from "./outlorePalettes";
import { parchmentPalettes } from "./parchmentPalettes";
import { rosePinePalettes } from "./rosePinePalettes";
import type { Theme } from "./themeRules";
import { tidePalettes } from "./tidePalettes";
import { tokyoNightPalettes } from "./tokyoNightPalettes";

/**
 * The dark palette, the app's original look: one dark navy, flat surfaces told apart by a slightly lighter or darker
 * step, thin borders, and a single blue accent. State colors are the only others.
 */
const iskiosDark = {
  accent: "#386cc9",
  accentSoft: "#1f3350",
  accentText: "#8db3ff",
  /** A hairline between surfaces. */
  border: "#2a3a4f",
  borderStrong: "#3b4e68",
  /** A reply in a conversation: a step lighter than the page. */
  bubble: "#1d2b3d",
  /** The owner's message in a conversation: a step bluer than a reply. */
  bubbleUser: "#24384f",
  /** Fields, menus, and tips: the step above the page. */
  canvas: "#1a2635",
  control: "#1c2a3b",
  controlActive: "#2b3d55",
  controlHover: "#243449",
  /** The small button at a card's corner that opens its quest: a control step, so the pale emblem reads on it. */
  cornerButton: "#2b3d55",
  danger: "#e5604f",
  dangerSoft: "#3a2224",
  dangerText: "#f08b7d",
  /** The outline of a control or card. */
  edge: "#34465e",
  frame: "#1c2a3b",
  /** The tints the Islands layout's canvas glows with, cool and warm (a grey in the black and white theme). */
  glowCool: "#4f86e8",
  glowWarm: "#e0a537",
  /** The window behind the sidebar and the page. */
  ground: "#0f1722",
  /** Headings and icons that stand out from the plain text. */
  highlight: "#c3cddb",
  /** The stroke behind Attention. */
  marker: "#3d3524",
  onAccent: "#ffffff",
  /** Text and icons on the sidebar. */
  onGround: "#aebbcc",
  /** The page behind panels and cards. */
  page: "#172230",
  placeholder: "#66758a",
  /** The shadow under large titles, which lifts them off the page. */
  shadow: "#000",
  sidebar: "#111a26",
  success: "#4fb872",
  successSoft: "#1d3a2b",
  successText: "#7fd49a",
  surface: "#1c2a3b",
  /** A terminal snapshot in a message. */
  terminal: "#2a4562",
  text: "#e8edf4",
  textDim: "#66758a",
  textMuted: "#8796ab",
  textSecondary: "#b4c0d0",
  /** What marks an Underway state: the accent in most themes, a blue of its own where the accent is grey. */
  underway: "#4f86e8",
  underwaySoft: "#1f3350",
  underwayText: "#8db3ff",
  violet: "#9a82e0",
  violetSoft: "#2c2745",
  warning: "#e0a537",
  warningSoft: "#3a3220",
  warningText: "#ecc063",
  yellow: "#efda70",
  yellowSoft: "#39341d",
} as const;

/** A palette: every color the app uses, under the same names in each look. */
export type Palette = { readonly [Name in keyof typeof iskiosDark]: string };

/**
 * The light palette: warm parchment surfaces, ink-navy text, and the same blue accent a step deeper so it reads on
 * light. Surfaces keep the dark palette's order of steps (the cards and fields sit a step above the page).
 */
const iskiosLight: Palette = {
  accent: "#3f5f94",
  accentSoft: "#e0e7f2",
  accentText: "#2f4d80",
  border: "#e0d6c9",
  borderStrong: "#cdbfae",
  bubble: "#fbf8f3",
  bubbleUser: "#e3eaf4",
  canvas: "#fbf8f3",
  control: "#f8f4ee",
  controlActive: "#e4dacd",
  controlHover: "#eee6db",
  cornerButton: "#e4dacd",
  danger: "#c8402f",
  dangerSoft: "#f6dcd7",
  dangerText: "#a8301f",
  edge: "#d5c9ba",
  frame: "#f8f4ee",
  glowCool: "#3f5f94",
  glowWarm: "#c98a14",
  ground: "#ebe3d8",
  highlight: "#2a3a4f",
  marker: "#f3e4bd",
  onAccent: "#ffffff",
  onGround: "#4d5b6d",
  page: "#f3ece3",
  placeholder: "#9a9086",
  shadow: "rgba(255,255,255,0)",
  sidebar: "#f7f0e8",
  success: "#3f9a5f",
  successSoft: "#d9eddf",
  successText: "#216b3c",
  surface: "#f8f4ee",
  terminal: "#e1e8f1",
  text: "#1c2838",
  textDim: "#9a9086",
  textMuted: "#6b7686",
  textSecondary: "#46546a",
  underway: "#3f5f94",
  underwaySoft: "#e0e7f2",
  underwayText: "#2f4d80",
  violet: "#7a5fc7",
  violetSoft: "#e6dff5",
  warning: "#c98a14",
  warningSoft: "#f7ebcb",
  warningText: "#8f5f0a",
  yellow: "#806900",
  yellowSoft: "#f5edc7",
};

/** Every ready-made theme's palettes, by its local slug: its dark and its light look. */
export const palettes = {
  catppuccin: catppuccinPalettes,
  "deep-night": deepNightPalettes,
  flexoki: flexokiPalettes,
  iskios: { dark: iskiosDark, light: iskiosLight },
  mono: monoPalettes,
  neutral: neutralPalettes,
  one: onePalettes,
  outlore: outlorePalettes,
  parchment: parchmentPalettes,
  "rose-pine": rosePinePalettes,
  tide: tidePalettes,
  "tokyo-night": tokyoNightPalettes,
} as const satisfies Record<Theme, Record<ColorScheme, Palette>>;
