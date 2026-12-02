import { Appearance, Platform } from "react-native";
import { type ColorScheme, type ColorSchemePreference, preferenceOf, schemeOf } from "./colorSchemeRules";
import { syncDesktopTheme } from "./desktopTheme";
import { type Theme, themeOf } from "./themeRules";

const storageKey = "outlore.colorScheme";
const themeKey = "outlore.theme";

/** Every platform (web, desktop, Android) can now switch themes and look reactively with no reload (ADR 0031). */
export const canChooseColorScheme = true;

const hasLocalStorage = Platform.OS === "web" && typeof localStorage !== "undefined";

/** The system's look; a system that states none keeps the app's original dark look. */
const systemSchemeOf = (): ColorScheme => (Appearance.getColorScheme() === "light" ? "light" : "dark");

/** The initial look preference read at module load; reactive screens read `useTheme().look` instead. */
export const colorPreference: ColorSchemePreference = hasLocalStorage
  ? preferenceOf(localStorage.getItem(storageKey))
  : "system";

/** The initial resolved look at module load; reactive screens read `useTheme().scheme` instead. */
export const colorScheme: ColorScheme = schemeOf(colorPreference, systemSchemeOf());

/** The initial theme slug read at module load; reactive screens read `useTheme().classicSlug` instead. */
export const theme: Theme = hasLocalStorage ? themeOf(localStorage.getItem(themeKey)) : "one";

/** No-op kept for callers until Batch 4 removes reload-resumption hooks (ADR 0031 removes reload-on-theme-change). */
export function rememberPlace(_place: string): void {}

/** Always null now that theme switches recolor in place with no window reload (ADR 0031). */
export const resumedPlace: string | null = null;

/** Persists the look preference on web; live recoloring is driven by ThemeProvider. */
export function chooseColorPreference(preference: ColorSchemePreference): void {
  if (hasLocalStorage) localStorage.setItem(storageKey, preference);
}

/** Persists the Classic theme slug on web; live recoloring is driven by ThemeProvider. */
export function chooseTheme(chosen: Theme): void {
  if (hasLocalStorage) localStorage.setItem(themeKey, chosen);
}

/** Applies the initial web appearance and desktop icon; ThemeProvider keeps them updated reactively. */
export function applyAppearance(ground: string): () => void {
  if (!hasLocalStorage || typeof document === "undefined") return () => {};
  void syncDesktopTheme(window.outlore, theme);
  document.documentElement.style.colorScheme = colorScheme;
  document.documentElement.style.backgroundColor = ground;
  return () => {};
}
