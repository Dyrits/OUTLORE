import { isRecord } from "./objects.ts";

/** What an app keeps about updating itself: the owner's switch and when it last looked for a release. */
export type AppUpdateSettings = { readonly isEnabled: boolean; readonly lastCheckedAt: number | null };

/** How long after the last check a return to the app looks again. */
export const returnCheckMilliseconds = 30 * 60 * 1000;

/**
 * Whether returning to the app should look for a release: nothing was ever looked for, or the last look ended long
 * enough ago. A last look in the future, as after the clock is set back, counts as long ago.
 */
export const isReturnCheckDue = (lastCheckedAt: number | null, now: number): boolean =>
  lastCheckedAt === null || now < lastCheckedAt || now - lastCheckedAt >= returnCheckMilliseconds;

/** The choice before the owner makes one: looking is on until the owner turns it off. */
export const defaultAppUpdateSettings: AppUpdateSettings = { isEnabled: true, lastCheckedAt: null };

/** Reads saved settings; anything missing or odd falls back field by field, so checking starts on. */
export const appUpdateSettingsOf = (saved: unknown): AppUpdateSettings => {
  if (!isRecord(saved)) return defaultAppUpdateSettings;
  const { isEnabled, lastCheckedAt } = saved;
  return {
    isEnabled: typeof isEnabled === "boolean" ? isEnabled : defaultAppUpdateSettings.isEnabled,
    lastCheckedAt: typeof lastCheckedAt === "number" ? lastCheckedAt : null,
  };
};
