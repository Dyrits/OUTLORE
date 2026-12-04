import { compareVersions, type FoundRelease, parseVersion } from "@outlore/contracts";
import type { UpdateStatus } from "../updateState";

/** The host of a URL, for the words of a failed request. */
export const hostOf = (url: string) => /^https?:\/\/([^/]+)/.exec(url)?.[1] ?? url;

/** A request to GitHub that failed, in words for the Updates section. */
export class RequestFailure extends Error {}

/** The status of a release that is found and waits for the owner. */
export const availableOf = (release: FoundRelease): UpdateStatus => ({
  _tag: "Available",
  notes: release.notes,
  pageUrl: release.pageUrl,
  sizeBytes: release.installer.size,
  version: release.version,
});

/** Whether a release is newer than another; false when either cannot be compared. */
export const isNewerRelease = (version: string, than: string) => {
  const found = parseVersion(version);
  const other = parseVersion(than);
  return found !== null && other !== null && compareVersions(found, other) > 0;
};

/**
 * Whether a refused download left the earlier file in place: the phone's module empties its download folder only after
 * it has found a network it may use (OutloreInstallerModule.kt).
 */
export const keepsEarlierDownload = (reason: unknown) =>
  reason instanceof Error && "code" in reason && (reason.code === "ERR_METERED" || reason.code === "OFFLINE");

/** A waiting update as ready again, saying what became of the last look for a newer one and nothing older. */
export const readyAgainOf = (
  { newerFailure: _failure, newerNote: _note, ...ready }: Extract<UpdateStatus, { _tag: "Ready" }>,
  newer: { readonly newerFailure?: string; readonly newerNote?: string },
): UpdateStatus => ({ ...ready, ...newer });
