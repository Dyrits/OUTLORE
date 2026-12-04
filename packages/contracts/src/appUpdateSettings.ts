import { isRecord } from "./objects.ts";

/** What an app keeps about updating itself: the owner's switch and when it last looked for a release. */
export type AppUpdateSettings = { readonly isEnabled: boolean; readonly lastCheckedAt: number | null };

/** Whether each status of an app's update lets a new look start: a download that waits, on disk or for Wi-Fi, does. */
const isLookedPast = {
  Available: true,
  Checking: false,
  Downloading: false,
  Failed: true,
  Idle: true,
  Ready: true,
  Unsupported: false,
} satisfies Record<string, boolean>;

/** Whether a look for a newer release may start from an app's update status: nothing is under way. */
export const canLookPast = (status: { readonly _tag: keyof typeof isLookedPast }) => isLookedPast[status._tag];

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
