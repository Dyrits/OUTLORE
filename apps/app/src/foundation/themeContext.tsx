import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, type ImageStyle, Platform, StyleSheet, type TextStyle, type ViewStyle } from "react-native";
import { type ColorScheme, type ColorSchemePreference, preferenceOf } from "./colorSchemeRules";
import { type AccessibilityFloors, type DerivedTheme, defaultAccessibilityFloors, deriveTokens } from "./deriveTokens";
import { syncDesktopTheme } from "./desktopTheme";
import { deviceStorage } from "./deviceStorage";
import { useDisplayPreference } from "./displayPreference";
import { scaledText, textScales } from "./displayPreferenceRules";
import type { Palette } from "./palettes";
import { useSystemAccessibility } from "./systemAccessibility";
import { storedThemeOf, type Theme, themeSlugOf } from "./themeRules";
import { displayedStyleOf, sharedThemeStyle, type ThemeStyle } from "./themeStyle";
import { withTypeface } from "./typeface";

// Reactive theme provider and hook factory so switching Realms or themes recolors in place with no reload (ADR 0031).

/** Device storage keys holding the device-level theme and Look fallback. */
export const themeStorageKeys = {
  look: "outlore.colorScheme",
  theme: "outlore.theme",
  // The whole theme record; the stored name is kept from when it held only a Custom theme, so a saved one still reads.
  themeRecord: "outlore.customTheme",
} as const;

const storageLookKey = themeStorageKeys.look;
const storageThemeKey = themeStorageKeys.theme;
const storageThemeRecordKey = themeStorageKeys.themeRecord;

/** Maps a stored color-scheme preference to its Realm Look literal. */
export const lookByPreference = {
  dark: "Dark",
  light: "Light",
  system: "System",
} as const satisfies Record<ColorSchemePreference, RealmLook>;

const preferenceByLook = {
  Dark: "dark",
  Light: "light",
  System: "system",
} as const satisfies Record<RealmLook, ColorSchemePreference>;

const readSystemScheme = (): ColorScheme => (Appearance.getColorScheme() === "light" ? "light" : "dark");

// Kept in the device's own store, the phone's secure store included, so the theme outlives a restart everywhere.
const readStoredTheme = (): RealmTheme =>
  storedThemeOf(deviceStorage.getItem(storageThemeRecordKey), deviceStorage.getItem(storageThemeKey));

const readStoredLook = (): RealmLook => lookByPreference[preferenceOf(deviceStorage.getItem(storageLookKey))];

/** The reactive theme value provided to every component in the app. */
export type ThemeContextValue = DerivedTheme & {
  readonly classicSlug: Theme;
  readonly look: RealmLook;
  /** The tokens another theme and Look would give on this device, for a preview of them. */
  readonly previewTheme: (theme: RealmTheme, look: RealmLook) => DerivedTheme;
  readonly realmTheme: RealmTheme;
  readonly setLook: (next: RealmLook) => void;
  readonly setRealmTheme: (next: RealmTheme) => void;
};

const buildValue = (
  realmTheme: RealmTheme,
  look: RealmLook,
  systemScheme: ColorScheme,
  accessibility: AccessibilityFloors,
  setRealmTheme: (next: RealmTheme) => void,
  setLook: (next: RealmLook) => void,
): ThemeContextValue => {
  const derived = deriveTokens(realmTheme, look, systemScheme, accessibility);
  const classicSlug = themeSlugOf(realmTheme.name);
  return {
    ...derived,
    classicSlug,
    look,
    previewTheme: (theme, next) => deriveTokens(theme, next, systemScheme, accessibility),
    realmTheme,
    setLook,
    setRealmTheme,
  };
};

const defaultContextValue = buildValue(
  readStoredTheme(),
  readStoredLook(),
  readSystemScheme(),
  defaultAccessibilityFloors,
  () => {},
  () => {},
);

const ThemeContext = createContext<ThemeContextValue>(defaultContextValue);

const applyWebAppearance = (value: ThemeContextValue): void => {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.colorScheme = value.scheme;
  root.style.backgroundColor = value.colors.ground;
  for (const [token, hex] of Object.entries(value.colors)) {
    root.style.setProperty(`--outlore-${token}`, hex);
  }
  if (typeof window !== "undefined") void syncDesktopTheme(window.outlore, value.classicSlug);
};

/** Props for ThemeProvider; pass realmTheme and look to control the theme from the active Realm, and accessibility to override the system settings. */
export type ThemeProviderProps = {
  readonly accessibility?: AccessibilityFloors;
  readonly children?: ReactNode;
  readonly initialLook?: RealmLook;
  readonly initialTheme?: RealmTheme;
  readonly look?: RealmLook;
  readonly onLookChange?: (next: RealmLook) => void;
  readonly onThemeChange?: (next: RealmTheme) => void;
  readonly realmTheme?: RealmTheme;
};

/** Provides reactive theme tokens to the tree and updates web CSS variables and desktop appearance in place. */
export function ThemeProvider({
  accessibility: controlledAccessibility,
  children,
  initialLook,
  initialTheme,
  look: controlledLook,
  onLookChange,
  onThemeChange,
  realmTheme: controlledTheme,
}: ThemeProviderProps) {
  const [localTheme, setLocalTheme] = useState<RealmTheme>(() => initialTheme ?? readStoredTheme());
  const [localLook, setLocalLook] = useState<RealmLook>(() => initialLook ?? readStoredLook());
  const [systemScheme, setSystemScheme] = useState<ColorScheme>(readSystemScheme);

  const systemAccessibility = useSystemAccessibility();
  const accessibility = controlledAccessibility ?? systemAccessibility;
  const activeTheme = controlledTheme ?? localTheme;
  const activeLook = controlledLook ?? localLook;

  const setRealmTheme = useCallback(
    (next: RealmTheme) => {
      if (controlledTheme === undefined) {
        setLocalTheme(next);
        deviceStorage.setItem(storageThemeRecordKey, JSON.stringify(next));
        deviceStorage.setItem(storageThemeKey, themeSlugOf(next.name));
      }
      onThemeChange?.(next);
    },
    [controlledTheme, onThemeChange],
  );

  const setLook = useCallback(
    (next: RealmLook) => {
      if (controlledLook === undefined) {
        setLocalLook(next);
        deviceStorage.setItem(storageLookKey, preferenceByLook[next]);
      }
      onLookChange?.(next);
    },
    [controlledLook, onLookChange],
  );

  useEffect(() => {
    const subscription = Appearance.addChangeListener(() => setSystemScheme(readSystemScheme()));
    return () => subscription.remove();
  }, []);

  const { density, textSize } = useDisplayPreference();

  const value = useMemo(() => {
    const built = buildValue(activeTheme, activeLook, systemScheme, accessibility, setRealmTheme, setLook);
    return { ...built, style: displayedStyleOf(built.style, density === "compact", textScales[textSize]) };
  }, [accessibility, activeLook, activeTheme, density, setLook, setRealmTheme, systemScheme, textSize]);

  useEffect(() => {
    applyWebAppearance(value);
  }, [value]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const style = document.createElement("style");
    style.textContent = "* { scrollbar-width: none; } ::-webkit-scrollbar { display: none; }";
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Reads the active reactive theme tokens, scheme, state tones, style, and setters from ThemeProvider. */
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

type NamedStyles<T> = { readonly [Key in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** A sheet with every entry's type scaled. */
const scaledSheet = <T extends NamedStyles<T>>(sheet: T, scale: number): T => {
  const scaled = { ...sheet };
  for (const name in scaled) scaled[name] = scaledText(scaled[name], scale);
  return scaled;
};

/** Creates a hook that builds and WeakMap-caches a StyleSheet per active Palette and style, restyling on theme switch. */
export function makeThemedStyles<const T extends NamedStyles<T>>(
  factory: (colors: Palette, style: ThemeStyle) => T,
): () => T {
  const cache = new WeakMap<Palette, { readonly sheet: T; readonly style: ThemeStyle }>();
  return () => {
    const { colors, style } = useTheme();
    const cached = cache.get(colors);
    if (cached !== void 0 && cached.style === style) return cached.sheet;
    const made = factory(colors, style);
    // Only a theme with a typeface of its own needs it filled in; the classic ones keep the sheets as written.
    const isShared = style.fonts.sans === sharedThemeStyle.fonts.sans;
    const faced = isShared ? made : withTypeface(made, style.fonts.sans);
    const sheet = StyleSheet.create(style.textScale === 1 ? faced : scaledSheet(faced, style.textScale));
    cache.set(colors, { sheet, style });
    return sheet;
  };
}
