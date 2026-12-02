import type { RealmLook, RealmTheme } from "@outlore/contracts";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Appearance, type ImageStyle, Platform, StyleSheet, type TextStyle, type ViewStyle } from "react-native";
import { type ColorScheme, type ColorSchemePreference, preferenceOf } from "./colorSchemeRules";
import {
  type AccessibilityFloors,
  type DerivedTheme,
  defaultAccessibilityFloors,
  deriveTokens,
  type StateTones,
} from "./deriveTokens";
import { syncDesktopTheme } from "./desktopTheme";
import type { Palette } from "./palettes";
import { classicNameOf, type Theme, themeOf, themeSlugOf } from "./themeRules";

// Reactive theme provider and hook factory so switching Realms or editing a theme recolors in place with no reload (ADR 0031).

const storageLookKey = "outlore.colorScheme";
const storageThemeKey = "outlore.theme";
const storageCustomKey = "outlore.customTheme";

const hasStorage = Platform.OS === "web" && typeof localStorage !== "undefined";

/** Maps a legacy lowercase ColorSchemePreference to the contract RealmLook. */
export const realmLookOf = (preference: ColorSchemePreference): RealmLook => {
  if (preference === "light") return "Light";
  if (preference === "dark") return "Dark";
  return "System";
};

/** Maps a contract RealmLook to the lowercase ColorSchemePreference. */
export const preferenceFromLook = (look: RealmLook): ColorSchemePreference => {
  if (look === "Light") return "light";
  if (look === "Dark") return "dark";
  return "system";
};

const readSystemScheme = (): ColorScheme => (Appearance.getColorScheme() === "light" ? "light" : "dark");

const readStoredTheme = (): RealmTheme => {
  if (!hasStorage) return { _tag: "Classic", name: "One" };
  const customRaw = localStorage.getItem(storageCustomKey);
  if (customRaw !== null) {
    try {
      const parsed = JSON.parse(customRaw) as RealmTheme;
      if (parsed !== null && typeof parsed === "object" && parsed._tag === "Custom") return parsed;
    } catch {
      // Ignore corrupt local custom theme and fall back to Classic.
    }
  }
  return { _tag: "Classic", name: classicNameOf(themeOf(localStorage.getItem(storageThemeKey))) };
};

const readStoredLook = (): RealmLook =>
  hasStorage ? realmLookOf(preferenceOf(localStorage.getItem(storageLookKey))) : "System";

/** The reactive theme value provided to every component in the app. */
export type ThemeContextValue = DerivedTheme & {
  readonly classicSlug: Theme;
  readonly look: RealmLook;
  readonly outline: { readonly borderColor: string; readonly borderWidth: number };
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
  const classicSlug = realmTheme._tag === "Classic" ? themeSlugOf(realmTheme.name) : themeSlugOf(realmTheme.base);
  return {
    ...derived,
    classicSlug,
    look,
    outline: { borderColor: derived.colors.edge, borderWidth: 1 },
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

/** Props for ThemeProvider; pass realmTheme and look to control the theme from the active Realm. */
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
  accessibility = defaultAccessibilityFloors,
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

  const activeTheme = controlledTheme ?? localTheme;
  const activeLook = controlledLook ?? localLook;

  const setRealmTheme = useCallback(
    (next: RealmTheme) => {
      if (controlledTheme === undefined) {
        setLocalTheme(next);
        if (hasStorage) {
          if (next._tag === "Classic") {
            localStorage.removeItem(storageCustomKey);
            localStorage.setItem(storageThemeKey, themeSlugOf(next.name));
          } else {
            localStorage.setItem(storageCustomKey, JSON.stringify(next));
            localStorage.setItem(storageThemeKey, themeSlugOf(next.base));
          }
        }
      }
      onThemeChange?.(next);
    },
    [controlledTheme, onThemeChange],
  );

  const setLook = useCallback(
    (next: RealmLook) => {
      if (controlledLook === undefined) {
        setLocalLook(next);
        if (hasStorage) localStorage.setItem(storageLookKey, preferenceFromLook(next));
      }
      onLookChange?.(next);
    },
    [controlledLook, onLookChange],
  );

  useEffect(() => {
    const subscription = Appearance.addChangeListener(() => setSystemScheme(readSystemScheme()));
    return () => subscription.remove();
  }, []);

  const value = useMemo(
    () => buildValue(activeTheme, activeLook, systemScheme, accessibility, setRealmTheme, setLook),
    [accessibility, activeLook, activeTheme, setLook, setRealmTheme, systemScheme],
  );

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

/** Reads the active reactive theme tokens, scheme, state tones, and setters from ThemeProvider. */
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

type NamedStyles<T> = { readonly [Key in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** Creates a hook that builds and WeakMap-caches a StyleSheet per active Palette, recoloring instantly on theme switch. */
export function makeThemedStyles<const T extends NamedStyles<T>>(
  factory: (colors: Palette, stateTones: StateTones) => T,
): () => T {
  const cache = new WeakMap<Palette, T>();
  return () => {
    const { colors, stateTones } = useTheme();
    const cached = cache.get(colors);
    if (cached !== undefined) return cached;
    const created = StyleSheet.create(factory(colors, stateTones));
    cache.set(colors, created);
    return created;
  };
}
