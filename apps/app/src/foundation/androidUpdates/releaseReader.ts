import { checksumsOf, chooseReleaseFor, type FoundRelease, listingsOf, plainNotesOf } from "@outlore/contracts";
import { messageOf } from "../client";
import type { AndroidUpdateOptions } from "./controllerTypes";
import { hostOf, RequestFailure } from "./releaseStatus";

/** What the phone's updater reads from GitHub, and how it stops a read under way. */
export type ReleaseReader = ReturnType<typeof createReleaseReader>;

/**
 * Reads GitHub's release list and a release's checksums for the phone's updater, one request at a time, each stopped
 * after half a minute or by `abort`. The request carries the app's name and version and nothing about the owner.
 */
export const createReleaseReader = (
  options: Pick<AndroidUpdateOptions, "currentVersion" | "fetch" | "releasesUrl">,
) => {
  const { currentVersion, releasesUrl } = options;
  let current: AbortController | null = null;

  const request = async <Result>(
    url: string,
    headers: Record<string, string>,
    read: (response: Response) => Promise<Result>,
  ) => {
    const abort = new AbortController();
    current = abort;
    const timeout = setTimeout(() => abort.abort(), 30_000);
    try {
      const response = await options.fetch(url, {
        credentials: "omit",
        headers: { ...headers, "User-Agent": `Outlore/${currentVersion}` },
        signal: abort.signal,
      });
      if (!response.ok) throw new RequestFailure(`GitHub answered ${response.status} for ${hostOf(url)}.`);
      return await read(response);
    } catch (reason) {
      if (reason instanceof RequestFailure) throw reason;
      throw new RequestFailure(`Could not read ${hostOf(url)}: ${messageOf(reason)}`);
    } finally {
      clearTimeout(timeout);
      current = null;
    }
  };

  return {
    abort: () => current?.abort(),

    /** The hash of each file a release lists. */
    checksums: async (url: string) => checksumsOf(await request(url, {}, (response) => response.text())),

    /** The newest newer release with an APK and checksums, or none, with why when a newer one cannot be used. */
    async find(): Promise<{ readonly note: string | null; readonly release: FoundRelease | null }> {
      const listings = listingsOf(
        await request(releasesUrl, { Accept: "application/vnd.github+json" }, (response) => response.json()),
      );
      const choice = chooseReleaseFor(listings, currentVersion, (number) => `Outlore-${number}-android.apk`);
      if (choice._tag === "None") return { note: choice.reason, release: null };
      return { note: null, release: { ...choice.release, notes: plainNotesOf(choice.release.notes) } };
    },
  };
};
