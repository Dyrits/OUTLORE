import {
  defaultRealmId,
  defaultRealmLook,
  defaultRealmTheme,
  isSeededRealmAppearance,
  type Realm,
  type RealmId,
  type RealmLook,
  type RealmTheme,
} from "@outlore/contracts";
import type { ServiceClient } from "../foundation/client";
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

/** Decides whether the device's stored theme and Look should be adopted into `hostKey`'s seeded Iskios Realm once. */
export function deviceAppearanceToAdopt(
  hostKey: string,
  realms: ReadonlyArray<Realm>,
  storage: CardStorage = deviceCardStorage,
): DeviceThemeAdoption {
  if (readAdoptedHosts(storage).includes(hostKey)) return null;
  const iskios = realms.find((realm) => realm.id === defaultRealmId);
  if (iskios === undefined) return null;
  if (!isSeededRealmAppearance(iskios)) return { kind: "skip" };

  const storedThemeRecord = storage.getItem(themeStorageKeys.themeRecord);
  const storedSlug = storage.getItem(themeStorageKeys.theme);
  const storedLook = storage.getItem(themeStorageKeys.look);
  const hasStoredTheme = storedThemeRecord !== null || storedSlug !== null;
  const hasStoredLook = storedLook !== null;
  if (!hasStoredTheme && !hasStoredLook) return { kind: "skip" };

  const theme = hasStoredTheme ? storedThemeOf(storedThemeRecord, storedSlug) : defaultRealmTheme;
  const look = hasStoredLook ? lookByPreference[preferenceOf(storedLook)] : defaultRealmLook;
  if (isSeededRealmAppearance({ look, theme })) return { kind: "skip" };
  return { kind: "adopt", look, realmId: iskios.id, theme };
}

/** Records that `hostKey` has finished its one-time device theme check so it never runs again. */
export function markDeviceThemeAdopted(hostKey: string, storage: CardStorage = deviceCardStorage): void {
  const existing = readAdoptedHosts(storage);
  if (existing.includes(hostKey)) return;
  storage.setItem(adoptedHostsStorageKey, JSON.stringify([...existing, hostKey]));
}

/** Runs each host's one-time device theme check for a running store. */
export interface DeviceThemeAdopter {
  /** Adopts the device's theme into the host's seeded Iskios Realm if this host has not been checked. */
  readonly adopt: (
    client: ServiceClient,
    hostKey: string,
    realms: ReadonlyArray<Realm>,
    onAdopted: (updated: Realm) => void,
  ) => void;
  /** Ends the host's check for good, as when the owner has chosen the default Realm's appearance. */
  readonly settle: (hostKey: string) => void;
}

/** Creates an adopter that remembers finished checks for as long as it lives, as storage may refuse the marker. */
export function createDeviceThemeAdopter(storage: CardStorage = deviceCardStorage): DeviceThemeAdopter {
  const pending = new Set<string>();
  const settled = new Set<string>();
  const settle = (hostKey: string) => {
    settled.add(hostKey);
    markDeviceThemeAdopted(hostKey, storage);
  };
  return {
    adopt: (client, hostKey, realms, onAdopted) => {
      if (settled.has(hostKey) || pending.has(hostKey)) return;
      const plan = deviceAppearanceToAdopt(hostKey, realms, storage);
      if (plan === null) return;
      if (plan.kind === "skip") return settle(hostKey);
      pending.add(hostKey);
      void client
        .request({
          _tag: "UpdateRealm",
          look: plan.look,
          realmId: plan.realmId,
          shouldRequireSeededAppearance: true,
          theme: plan.theme,
        })
        .then(
          (updated) => {
            // A choice the owner made while this was pending settled the check, and this answer predates it.
            if (settled.has(hostKey)) return;
            settle(hostKey);
            onAdopted(updated);
          },
          () => {
            // A transient refusal leaves the host unchecked, so a later list tries again.
          },
        )
        .finally(() => {
          pending.delete(hostKey);
        });
    },
    settle,
  };
}
