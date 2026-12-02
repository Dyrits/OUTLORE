import {
  defaultRealmId,
  defaultRealmLook,
  defaultRealmTheme,
  type Realm,
  type RealmId,
  type RealmLook,
  type RealmTheme,
} from "@outlore/contracts";
import { preferenceOf } from "../foundation/colorSchemeRules";
import { lookByPreference, themeStorageKeys } from "../foundation/themeContext";
import { storedThemeOf } from "../foundation/themeRules";
import { type CardStorage, deviceCardStorage } from "./realmCards";

// One-time adoption of the device's pre-Realm theme and Look into a host's seeded Iskios Realm (D6, CHG-0881).

/** Storage key recording which host keys have already checked or adopted the device's stored theme. */
export const adoptedHostsStorageKey = "outlore:adopted-realm-theme-1";

/** What the device should do with its stored theme and Look for a host's default Realm. */
export type DeviceThemeAdoption =
  | {
      readonly kind: "adopt";
      readonly look: RealmLook;
      readonly realmId: RealmId;
      readonly theme: RealmTheme;
    }
  | { readonly kind: "skip" }
  | null;

const readAdoptedHosts = (storage: CardStorage): ReadonlyArray<string> => {
  const raw = storage.getItem(adoptedHostsStorageKey);
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
};

const isDefaultTheme = (theme: RealmTheme): boolean =>
  theme._tag === "Classic" && defaultRealmTheme._tag === "Classic" && theme.name === defaultRealmTheme.name;

const isSeededAppearance = (realm: Realm): boolean => isDefaultTheme(realm.theme) && realm.look === defaultRealmLook;

/** Decides whether the device's stored theme and Look should be adopted into `hostKey`'s seeded Iskios Realm once. */
export function deviceAppearanceToAdopt(
  hostKey: string,
  realms: ReadonlyArray<Realm>,
  storage: CardStorage = deviceCardStorage,
): DeviceThemeAdoption {
  if (readAdoptedHosts(storage).includes(hostKey)) return null;
  const iskios = realms.find((realm) => realm.id === defaultRealmId);
  if (iskios === undefined) return null;
  if (!isSeededAppearance(iskios)) return { kind: "skip" };

  const storedCustom = storage.getItem(themeStorageKeys.custom);
  const storedSlug = storage.getItem(themeStorageKeys.theme);
  const storedLook = storage.getItem(themeStorageKeys.look);
  const hasStoredTheme = storedCustom !== null || storedSlug !== null;
  const hasStoredLook = storedLook !== null;
  if (!hasStoredTheme && !hasStoredLook) return { kind: "skip" };

  const theme = hasStoredTheme ? storedThemeOf(storedCustom, storedSlug) : defaultRealmTheme;
  const look = hasStoredLook ? lookByPreference[preferenceOf(storedLook)] : defaultRealmLook;
  if (isDefaultTheme(theme) && look === defaultRealmLook) {
    return { kind: "skip" };
  }
  return { kind: "adopt", look, realmId: iskios.id, theme };
}

/** Records that `hostKey` has finished its one-time device theme check so it never runs again. */
export function markDeviceThemeAdopted(hostKey: string, storage: CardStorage = deviceCardStorage): void {
  const existing = readAdoptedHosts(storage);
  if (existing.includes(hostKey)) return;
  storage.setItem(adoptedHostsStorageKey, JSON.stringify([...existing, hostKey]));
}
