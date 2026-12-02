import type { RealmLook } from "@outlore/contracts";

/** The two looks the app has. */
export type ColorScheme = "dark" | "light";

/** What the owner may choose: a look, or to follow the system's. */
export const colorSchemePreferences = ["system", "light", "dark"] as const;

/** One of the owner's choices of look. */
export type ColorSchemePreference = (typeof colorSchemePreferences)[number];

const schemeByChoice = {
  Dark: "dark",
  dark: "dark",
  Light: "light",
  light: "light",
  System: null,
  system: null,
} as const satisfies Record<ColorSchemePreference | RealmLook, ColorScheme | null>;

/** The preference a stored value names; anything unknown, or nothing stored, follows the system. */
export const preferenceOf = (stored: string | null): ColorSchemePreference =>
  colorSchemePreferences.find((preference) => preference === stored) ?? "system";

/** The look a preference or Realm Look gives, given the look the system asks for. */
export const schemeOf = (choice: ColorSchemePreference | RealmLook, system: ColorScheme): ColorScheme =>
  schemeByChoice[choice] ?? system;
