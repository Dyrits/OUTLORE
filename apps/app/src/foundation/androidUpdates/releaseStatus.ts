import type { FoundRelease } from "@outlore/contracts";
import { messageOf } from "../client";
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

/** What the look for a newer release than a waiting one has to say; a field left out has nothing to say. */
export type NewerLookNote = { readonly newerFailure?: string; readonly newerNote?: string };

/** The status of a release downloaded, checked and waiting for the owner to install it. */
export const readyOf = (release: FoundRelease): UpdateStatus => ({
  _tag: "Ready",
  newerFailure: null,
  newerNote: null,
  notes: release.notes,
  pageUrl: release.pageUrl,
  version: release.version,
});

/** What the phone is asked to download for a release, naming the app and its version to the server. */
export const apkRequestOf = (
  { installer }: FoundRelease,
  currentVersion: string,
  choices: { readonly keptFileName: string | null; readonly shouldAllowMetered: boolean },
) => ({ ...choices, fileName: installer.name, url: installer.url, userAgent: `Outlore/${currentVersion}` });

/** The hash a release lists for its APK; a release whose checksums name no such file cannot be used. */
export const listedHashOf = (sums: ReadonlyMap<string, string>, { installer, version }: FoundRelease) => {
  const sha512 = sums.get(installer.name);
  if (sha512 === undefined) throw new RequestFailure(`The checksums of release ${version} list no ${installer.name}.`);
  return sha512;
};

/** Refuses a downloaded APK whose hash is not the one the release lists. */
export const requireListedHash = (hash: string, listed: string, { installer, version }: FoundRelease) => {
  if (hash.toLowerCase() !== listed)
    throw new RequestFailure(
      `The downloaded ${installer.name} does not match the checksum of release ${version}, so it was deleted.`,
    );
};

/** What stands beside a waiting update when a newer release waits for an unmetered network. */
export const meteredNoteOf = (version: string): NewerLookNote => ({
  newerNote: `A newer release, ${version}, downloads once the phone is on Wi-Fi.`,
});

/** Whether Android refused a download because the network in use is metered. */
const isMeteredRefusal = (reason: unknown) =>
  reason instanceof Error && "code" in reason && reason.code === "ERR_METERED";

/** What a failed download of a newer release says beside the update that still waits. */
export const noteOfFailedDownload = (reason: unknown, version: string): NewerLookNote =>
  isMeteredRefusal(reason) ? meteredNoteOf(version) : { newerFailure: messageOf(reason) };

/**
 * Where a failed download leaves a phone with no update waiting: the release failed, or, when mobile data or the switch
 * stopped it, waits for the owner.
 */
export const statusOfFailedDownload = (reason: unknown, release: FoundRelease, isEnabled: boolean): UpdateStatus =>
  !isEnabled || isMeteredRefusal(reason)
    ? availableOf(release)
    : { _tag: "Failed", message: messageOf(reason), pageUrl: release.pageUrl };

/** A waiting update as ready again, saying what became of the last look for a newer one and nothing older. */
export const readyAgainOf = (waiting: Extract<UpdateStatus, { _tag: "Ready" }>, note: NewerLookNote): UpdateStatus => ({
  ...waiting,
  newerFailure: null,
  newerNote: null,
  ...note,
});
